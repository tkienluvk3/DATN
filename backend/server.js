const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const pool = require('./config/database');
const { loadProductStyles, replaceProductStyles } = require('./utils/productStyles');
const { loadProductVariants, saveProductVariants } = require('./utils/productVariants');

const app = express();

app.use(cors());
app.use('/api/try-on', express.json({ limit: '12mb' }), require('./routes/tryOn'));
app.use(express.json());
app.use('/api/affiliate', require('./routes/affiliate'));

app.post('/api/admin/login', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const jwtSecret = process.env.ADMIN_JWT_SECRET;

    if (!jwtSecret) return res.status(503).json({ message: 'Máy chủ chưa cấu hình ADMIN_JWT_SECRET.' });
    if (!email || !password) return res.status(400).json({ message: 'Vui lòng nhập email và mật khẩu.' });

    try {
        const [users] = await pool.query(
            "SELECT id, full_name, email, password_hash FROM users WHERE email = ? AND role = 'admin' AND status = 'active' LIMIT 1",
            [email]
        );
        if (!users.length || !(await bcrypt.compare(password, users[0].password_hash))) {
            return res.status(401).json({ message: 'Email hoặc mật khẩu không đúng.' });
        }

        const user = users[0];
        const token = jwt.sign({ sub: String(user.id), role: 'admin' }, jwtSecret, { expiresIn: '8h' });
        res.json({ token, admin: { id: user.id, name: user.full_name, email: user.email } });
    } catch (error) {
        console.error('Lỗi đăng nhập quản trị:', error.message);
        res.status(500).json({ message: 'Không thể đăng nhập quản trị.' });
    }
});

app.use('/api/admin', (req, res, next) => {
    const jwtSecret = process.env.ADMIN_JWT_SECRET;
    const authorization = req.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';

    if (!jwtSecret) return res.status(503).json({ message: 'Máy chủ chưa cấu hình ADMIN_JWT_SECRET.' });
    if (!token) return res.status(401).json({ message: 'Vui lòng đăng nhập quản trị.' });

    try {
        req.admin = jwt.verify(token, jwtSecret);
        if (req.admin.role !== 'admin') return res.status(403).json({ message: 'Bạn không có quyền quản trị.' });
        next();
    } catch {
        res.status(401).json({ message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' });
    }
});

app.use('/api/admin', require('./routes/admin'));
app.use('/api/admin', require('./routes/stylistCreators'));
app.use('/api/customer', require('./routes/customer'));

app.get('/api/styles', async (req, res) => {
    try {
        const [styles] = await pool.query("SELECT id, name, slug, description FROM styles WHERE status = 'active' ORDER BY name");
        res.json(styles);
    } catch (error) {
        console.error('Lỗi tải phong cách:', error.message);
        res.status(500).json({ message: 'Không thể tải phong cách.' });
    }
});

app.get('/api/site-settings', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT setting_key, setting_value FROM site_settings
            WHERE setting_key IN ('store_name', 'contact_email', 'hotline', 'address')
        `);
        res.json(Object.fromEntries(rows.map((row) => [row.setting_key, row.setting_value])));
    } catch (error) {
        console.error('Lỗi tải thông tin cửa hàng:', error.message);
        res.status(500).json({ message: 'Không thể tải thông tin cửa hàng.' });
    }
});

// API kiểm tra kết nối MySQL
app.get('/api/test-db', async (req, res) => {
    try {
        const [rows] = await pool.query(
            'SELECT DATABASE() AS database_name'
        );

        res.json({
            success: true,
            message: 'Kết nối MySQL thành công!',
            database: rows[0].database_name
        });
    } catch (error) {
        console.error('Lỗi MySQL:', error.message);

        res.status(500).json({
            success: false,
            message: 'Kết nối MySQL thất bại.'
        });
    }
});
app.get('/api/products', async (req, res) => {
  try {
    const [products] = await pool.query(`
        SELECT
            p.id AS product_id, p.slug, p.name, p.description, p.base_price, p.sale_price, p.affiliate_url,
            c.name AS category_name,
            b.name AS brand_name,
            (SELECT image_url FROM product_images
                WHERE product_id = p.id
                ORDER BY is_primary DESC, sort_order, id LIMIT 1) AS image_url
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        LEFT JOIN brands b ON b.id = p.brand_id
        WHERE p.status = 'active'
        ORDER BY p.created_at DESC, p.id DESC
    `);
    const stylesByProduct = await loadProductStyles(
        pool,
        products.map((product) => Number(product.product_id)),
    );
    const variantsByProduct = await loadProductVariants(
        pool,
        products.map((product) => Number(product.product_id)),
        true,
    );
    res.json(products.map((product) => {
        const styles = (stylesByProduct.get(Number(product.product_id)) || [])
            .map((style) => style.name);
        const variants = (variantsByProduct.get(Number(product.product_id)) || [])
            .map(({ size, color, stock_quantity }) => ({
                size,
                color,
                stock_quantity,
            }));
        return {
            id: product.slug,
            name: product.name,
            category: product.category_name || 'Chưa phân loại',
            price: Number(product.sale_price ?? product.base_price),
            oldPrice: product.sale_price == null ? null : Number(product.base_price),
            image: product.image_url,
            tone: 'sand',
            partner: product.brand_name || 'MÂY',
            affiliateUrl: product.affiliate_url,
            description: product.description || '',
            style: styles[0] || '',
            styles,
            variants,
        };
    }));
  } catch (error) {
    console.error('Lỗi tải sản phẩm cửa hàng:', error.message);
    res.status(500).json({ message: 'Không thể tải sản phẩm.' });
  }
});

function normalizeProduct(body = {}) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const categoryId = Number(body.category_id);
    const brandId = body.brand_id ? Number(body.brand_id) : null;
    const basePrice = Number(body.base_price);
    const salePrice = body.sale_price === '' || body.sale_price == null
        ? null
        : Number(body.sale_price);
    const affiliateUrl = typeof body.affiliate_url === 'string' ? body.affiliate_url.trim() : '';
    const genderTarget = body.gender_target || 'unisex';
    const status = body.status || 'draft';

    if (!name || name.length > 200) return { error: 'Tên sản phẩm không hợp lệ.' };
    if (!Number.isInteger(categoryId) || categoryId < 1) return { error: 'Vui lòng chọn danh mục.' };
    if (brandId !== null && (!Number.isInteger(brandId) || brandId < 1)) return { error: 'Thương hiệu không hợp lệ.' };
    if (!Number.isFinite(basePrice) || basePrice < 0) return { error: 'Giá gốc không hợp lệ.' };
    if (salePrice !== null && (!Number.isFinite(salePrice) || salePrice < 0 || salePrice > basePrice)) {
        return { error: 'Giá khuyến mãi phải từ 0 đến giá gốc.' };
    }
    if (affiliateUrl) {
        try {
            const url = new URL(affiliateUrl);
            if (url.protocol !== 'https:' || url.username || url.password || affiliateUrl.length > 2048) {
                return { error: 'Link affiliate phải là URL HTTPS hợp lệ và không quá 2.048 ký tự.' };
            }
        } catch {
            return { error: 'Link affiliate phải là URL HTTPS hợp lệ.' };
        }
    }
    if (!['women', 'men', 'unisex', 'kids'].includes(genderTarget)) return { error: 'Đối tượng không hợp lệ.' };
    if (!['draft', 'active', 'hidden', 'out_of_stock'].includes(status)) return { error: 'Trạng thái không hợp lệ.' };
    let styleIds = null;
    if (Object.prototype.hasOwnProperty.call(body, 'style_ids')) {
        if (!Array.isArray(body.style_ids)) return { error: 'Danh sách phong cách không hợp lệ.' };
        styleIds = body.style_ids.map((id) =>
            typeof id === 'number' || (typeof id === 'string' && id.trim())
                ? Number(id)
                : NaN
        );
        if (styleIds.some((id) => !Number.isSafeInteger(id) || id < 1)) {
            return { error: 'Danh sách phong cách không hợp lệ.' };
        }
        styleIds = [...new Set(styleIds)];
    }
    let variants = null;
    if (Object.prototype.hasOwnProperty.call(body, 'variants')) {
        if (!Array.isArray(body.variants) || body.variants.length > 100) {
            return { error: 'Danh sách biến thể không hợp lệ.' };
        }
        variants = [];
        const variantIds = new Set();
        const combinations = new Set();
        for (const item of body.variants) {
            if (!item || typeof item !== 'object' || Array.isArray(item)) {
                return { error: 'Thông tin biến thể không hợp lệ.' };
            }
            const rawId = item.id;
            const id =
                rawId == null || rawId === ''
                    ? null
                    : typeof rawId === 'number' || typeof rawId === 'string'
                        ? Number(rawId)
                        : NaN;
            const size = typeof item.size === 'string' ? item.size.trim() : '';
            const color = typeof item.color === 'string' ? item.color.trim() : '';
            const rawQuantity = item.stock_quantity;
            const stockQuantity =
                typeof rawQuantity === 'number' ||
                (typeof rawQuantity === 'string' && rawQuantity.trim())
                    ? Number(rawQuantity)
                    : NaN;
            if (
                (id !== null && (!Number.isSafeInteger(id) || id < 1)) ||
                !Number.isSafeInteger(stockQuantity) ||
                stockQuantity < 0 ||
                size.length > 80 ||
                color.length > 80
            ) {
                return { error: 'Size, màu sắc hoặc số lượng biến thể không hợp lệ.' };
            }
            if (id === null && (!size || !color)) {
                return { error: 'Biến thể mới cần có cả size và màu sắc.' };
            }
            if (id !== null) {
                if (variantIds.has(id)) return { error: 'Biến thể bị lặp.' };
                variantIds.add(id);
            }
            if (size && color) {
                const combination = `${size.toLocaleLowerCase('vi')}\u0000${color.toLocaleLowerCase('vi')}`;
                if (id === null && combinations.has(combination)) {
                    return { error: 'Size và màu sắc của biến thể mới không được trùng nhau.' };
                }
                combinations.add(combination);
            }
            variants.push({ id, size, color, stock_quantity: stockQuantity });
        }
    }

    return {
        value: {
            name,
            categoryId,
            brandId,
            description: typeof body.description === 'string' ? body.description.trim() : null,
            material: typeof body.material === 'string' ? body.material.trim() || null : null,
            genderTarget,
            basePrice,
            salePrice,
            affiliateUrl: affiliateUrl || null,
            styleIds,
            variants,
            status,
            imageUrl: typeof body.image_url === 'string' ? body.image_url.trim() : '',
        },
    };
}

async function productStylesAreValid(connection, styleIds, productId = null) {
    if (!styleIds || !styleIds.length) return true;
    const [styles] = await connection.query(
        `SELECT s.id
         FROM styles s
         LEFT JOIN product_styles ps
            ON ps.style_id = s.id AND ps.product_id = ?
         WHERE s.id IN (?) AND (s.status = 'active' OR ps.product_id IS NOT NULL)`,
        [productId || 0, styleIds],
    );
    return styles.length === styleIds.length;
}

function slugify(value) {
    return value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/gi, 'd')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'san-pham';
}

async function savePrimaryImage(connection, productId, imageUrl) {
    const [images] = await connection.query(
        'SELECT id FROM product_images WHERE product_id = ? AND is_primary = 1 LIMIT 1',
        [productId]
    );

    if (!imageUrl) {
        if (images.length) {
            await connection.query('DELETE FROM product_images WHERE id = ?', [images[0].id]);
        }
        return;
    }

    if (images.length) {
        await connection.query(
            'UPDATE product_images SET image_url = ? WHERE id = ?',
            [imageUrl, images[0].id]
        );
    } else {
        await connection.query(
            'INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (?, ?, 1, 0)',
            [productId, imageUrl]
        );
    }
}

app.post('/api/admin/categories', async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name || name.length > 120) {
        return res.status(400).json({ message: 'Tên danh mục phải có từ 1 đến 120 ký tự.' });
    }

    try {
        const slugBase = slugify(name);
        const [existing] = await pool.query('SELECT id FROM categories WHERE slug = ? LIMIT 1', [slugBase]);
        const slug = existing.length ? `${slugBase}-${Date.now()}` : slugBase;
        const [result] = await pool.query(
            "INSERT INTO categories (name, slug, status) VALUES (?, ?, 'active')",
            [name, slug]
        );
        res.status(201).json({ id: result.insertId, name, message: 'Đã thêm danh mục.' });
    } catch (error) {
        console.error('Lỗi thêm danh mục:', error.message);
        res.status(500).json({ message: 'Không thể thêm danh mục.' });
    }
});

app.get('/api/admin/product-options', async (req, res) => {
    try {
        const [[categories], [brands], [styles]] = await Promise.all([
            pool.query("SELECT id, name FROM categories WHERE status = 'active' ORDER BY name"),
            pool.query("SELECT id, name FROM brands WHERE status = 'active' ORDER BY name"),
            pool.query('SELECT id, name, status FROM styles ORDER BY name'),
        ]);
        res.json({ categories, brands, styles });
    } catch (error) {
        console.error('Lỗi tải danh mục sản phẩm:', error.message);
        res.status(500).json({ message: 'Không thể tải danh mục, thương hiệu và phong cách.' });
    }
});

app.get('/api/admin/products', async (req, res) => {
    try {
        const [products] = await pool.query(`
            SELECT
                p.id, p.name, p.slug, p.description, p.material, p.gender_target,
                p.base_price, p.sale_price, p.affiliate_url, p.status, p.category_id, p.brand_id,
                p.created_at, p.updated_at,
                c.name AS category_name,
                b.name AS brand_name,
                (SELECT image_url FROM product_images
                    WHERE product_id = p.id
                    ORDER BY is_primary DESC, sort_order, id LIMIT 1) AS image_url,
                (SELECT COALESCE(SUM(stock_quantity), 0) FROM product_variants
                    WHERE product_id = p.id AND status = 'active') AS stock_quantity
            FROM products p
            LEFT JOIN categories c ON c.id = p.category_id
            LEFT JOIN brands b ON b.id = p.brand_id
            ORDER BY p.updated_at DESC, p.id DESC
        `);
        const stylesByProduct = await loadProductStyles(
            pool,
            products.map((product) => Number(product.id)),
            true,
        );
        const variantsByProduct = await loadProductVariants(
            pool,
            products.map((product) => Number(product.id)),
        );
        res.json(products.map((product) => {
            const styles = stylesByProduct.get(Number(product.id)) || [];
            return {
                ...product,
                style_ids: styles.map((style) => style.id),
                styles: styles.map((style) => style.name),
                variants: variantsByProduct.get(Number(product.id)) || [],
            };
        }));
    } catch (error) {
        console.error('Lỗi tải sản phẩm quản trị:', error.message);
        res.status(500).json({ message: 'Không thể tải danh sách sản phẩm.' });
    }
});

app.post('/api/admin/products', async (req, res) => {
    const { value, error } = normalizeProduct(req.body);
    if (error) return res.status(400).json({ message: error });

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        if (!(await productStylesAreValid(connection, value.styleIds))) {
            await connection.rollback();
            return res.status(400).json({ message: 'Có phong cách không còn hoạt động hoặc không tồn tại.' });
        }
        let slug = slugify(value.name);
        const [existing] = await connection.query('SELECT id FROM products WHERE slug = ? LIMIT 1', [slug]);
        if (existing.length) slug = `${slug}-${Date.now()}`;

        const [result] = await connection.query(
            `INSERT INTO products
                (category_id, brand_id, name, slug, description, material, gender_target, base_price, sale_price, affiliate_url, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [value.categoryId, value.brandId, value.name, slug, value.description, value.material,
                value.genderTarget, value.basePrice, value.salePrice, value.affiliateUrl, value.status]
        );
        await savePrimaryImage(connection, result.insertId, value.imageUrl);
        await replaceProductStyles(connection, result.insertId, value.styleIds || []);
        if (!(await saveProductVariants(connection, result.insertId, value.variants || []))) {
            await connection.rollback();
            return res.status(400).json({ message: 'Biến thể không thuộc sản phẩm mới.' });
        }
        await connection.commit();
        res.status(201).json({ id: result.insertId, message: 'Đã thêm sản phẩm.' });
    } catch (error) {
        await connection.rollback();
        console.error('Lỗi thêm sản phẩm:', error.message);
        res.status(500).json({ message: 'Không thể thêm sản phẩm.' });
    } finally {
        connection.release();
    }
});

app.put('/api/admin/products/:id', async (req, res) => {
    const productId = Number(req.params.id);
    const { value, error } = normalizeProduct(req.body);
    if (!Number.isInteger(productId) || productId < 1) return res.status(400).json({ message: 'Mã sản phẩm không hợp lệ.' });
    if (error) return res.status(400).json({ message: error });

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [products] = await connection.query('SELECT id FROM products WHERE id = ? LIMIT 1', [productId]);
        if (!products.length) {
            await connection.rollback();
            return res.status(404).json({ message: 'Không tìm thấy sản phẩm.' });
        }
        if (value.styleIds !== null && !(await productStylesAreValid(connection, value.styleIds, productId))) {
            await connection.rollback();
            return res.status(400).json({ message: 'Có phong cách không còn hoạt động hoặc không tồn tại.' });
        }
        const slugBase = slugify(value.name);
        const [existing] = await connection.query(
            'SELECT id FROM products WHERE slug = ? AND id <> ? LIMIT 1',
            [slugBase, productId]
        );
        const slug = existing.length ? `${slugBase}-${Date.now()}` : slugBase;
        await connection.query(
            `UPDATE products SET
                category_id = ?, brand_id = ?, name = ?, slug = ?, description = ?, material = ?,
                gender_target = ?, base_price = ?, sale_price = ?, affiliate_url = ?, status = ?
             WHERE id = ?`,
            [value.categoryId, value.brandId, value.name, slug, value.description, value.material,
                value.genderTarget, value.basePrice, value.salePrice, value.affiliateUrl, value.status, productId]
        );
        await savePrimaryImage(connection, productId, value.imageUrl);
        if (value.styleIds !== null) {
            await replaceProductStyles(connection, productId, value.styleIds);
        }
        if (
            value.variants !== null &&
            !(await saveProductVariants(connection, productId, value.variants))
        ) {
            await connection.rollback();
            return res.status(400).json({ message: 'Có biến thể không thuộc sản phẩm này.' });
        }
        await connection.commit();
        res.json({ message: 'Đã cập nhật sản phẩm.' });
    } catch (error) {
        await connection.rollback();
        console.error('Lỗi cập nhật sản phẩm:', error.message);
        res.status(500).json({ message: 'Không thể cập nhật sản phẩm.' });
    } finally {
        connection.release();
    }
});

app.delete('/api/admin/products/:id', async (req, res) => {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId < 1) return res.status(400).json({ message: 'Mã sản phẩm không hợp lệ.' });

    try {
        const [result] = await pool.query('DELETE FROM products WHERE id = ?', [productId]);
        if (!result.affectedRows) return res.status(404).json({ message: 'Không tìm thấy sản phẩm.' });
        res.json({ message: 'Đã xóa sản phẩm.' });
    } catch (error) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({ message: 'Sản phẩm đã phát sinh giao dịch nên không thể xóa.' });
        }
        console.error('Lỗi xóa sản phẩm:', error.message);
        res.status(500).json({ message: 'Không thể xóa sản phẩm.' });
    }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Backend đang chạy tại http://localhost:${PORT}`);
});