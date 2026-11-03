const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const pool = require('./config/database');

const app = express();

app.use(cors());
app.use(express.json());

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
            p.slug, p.name, p.description, p.base_price, p.sale_price,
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
    res.json(products.map((product) => ({
        id: product.slug,
        name: product.name,
        category: product.category_name || 'Chưa phân loại',
        price: Number(product.sale_price ?? product.base_price),
        oldPrice: product.sale_price == null ? null : Number(product.base_price),
        image: product.image_url,
        tone: 'sand',
        partner: product.brand_name || 'MÂY',
        affiliateUrl: null,
        description: product.description || '',
    })));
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
    const genderTarget = body.gender_target || 'unisex';
    const status = body.status || 'draft';

    if (!name || name.length > 200) return { error: 'Tên sản phẩm không hợp lệ.' };
    if (!Number.isInteger(categoryId) || categoryId < 1) return { error: 'Vui lòng chọn danh mục.' };
    if (brandId !== null && (!Number.isInteger(brandId) || brandId < 1)) return { error: 'Thương hiệu không hợp lệ.' };
    if (!Number.isFinite(basePrice) || basePrice < 0) return { error: 'Giá gốc không hợp lệ.' };
    if (salePrice !== null && (!Number.isFinite(salePrice) || salePrice < 0 || salePrice > basePrice)) {
        return { error: 'Giá khuyến mãi phải từ 0 đến giá gốc.' };
    }
    if (!['women', 'men', 'unisex', 'kids'].includes(genderTarget)) return { error: 'Đối tượng không hợp lệ.' };
    if (!['draft', 'active', 'hidden', 'out_of_stock'].includes(status)) return { error: 'Trạng thái không hợp lệ.' };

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
            status,
            imageUrl: typeof body.image_url === 'string' ? body.image_url.trim() : '',
        },
    };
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
        const [[categories], [brands]] = await Promise.all([
            pool.query("SELECT id, name FROM categories WHERE status = 'active' ORDER BY name"),
            pool.query("SELECT id, name FROM brands WHERE status = 'active' ORDER BY name"),
        ]);
        res.json({ categories, brands });
    } catch (error) {
        console.error('Lỗi tải danh mục sản phẩm:', error.message);
        res.status(500).json({ message: 'Không thể tải danh mục và thương hiệu.' });
    }
});

app.get('/api/admin/products', async (req, res) => {
    try {
        const [products] = await pool.query(`
            SELECT
                p.id, p.name, p.slug, p.description, p.material, p.gender_target,
                p.base_price, p.sale_price, p.status, p.category_id, p.brand_id,
                p.created_at, p.updated_at,
                c.name AS category_name,
                b.name AS brand_name,
                (SELECT image_url FROM product_images
                    WHERE product_id = p.id
                    ORDER BY is_primary DESC, sort_order, id LIMIT 1) AS image_url,
                (SELECT COALESCE(SUM(stock_quantity), 0) FROM product_variants
                    WHERE product_id = p.id) AS stock_quantity
            FROM products p
            LEFT JOIN categories c ON c.id = p.category_id
            LEFT JOIN brands b ON b.id = p.brand_id
            ORDER BY p.updated_at DESC, p.id DESC
        `);
        res.json(products);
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
        let slug = slugify(value.name);
        const [existing] = await connection.query('SELECT id FROM products WHERE slug = ? LIMIT 1', [slug]);
        if (existing.length) slug = `${slug}-${Date.now()}`;

        const [result] = await connection.query(
            `INSERT INTO products
                (category_id, brand_id, name, slug, description, material, gender_target, base_price, sale_price, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [value.categoryId, value.brandId, value.name, slug, value.description, value.material,
                value.genderTarget, value.basePrice, value.salePrice, value.status]
        );
        await savePrimaryImage(connection, result.insertId, value.imageUrl);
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
        const slugBase = slugify(value.name);
        const [existing] = await connection.query(
            'SELECT id FROM products WHERE slug = ? AND id <> ? LIMIT 1',
            [slugBase, productId]
        );
        const slug = existing.length ? `${slugBase}-${Date.now()}` : slugBase;
        await connection.query(
            `UPDATE products SET
                category_id = ?, brand_id = ?, name = ?, slug = ?, description = ?, material = ?,
                gender_target = ?, base_price = ?, sale_price = ?, status = ?
             WHERE id = ?`,
            [value.categoryId, value.brandId, value.name, slug, value.description, value.material,
                value.genderTarget, value.basePrice, value.salePrice, value.status, productId]
        );
        await savePrimaryImage(connection, productId, value.imageUrl);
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