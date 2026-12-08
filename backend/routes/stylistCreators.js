const express = require('express');
const pool = require('../config/database');

const router = express.Router();
const permissionStatuses = ['pending', 'approved', 'revoked'];
const creatorStatuses = ['active', 'hidden'];

function validId(value) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function isTikTokUrl(value) {
    if (typeof value !== 'string' || value.length > 1000) return false;
    try {
        const url = new URL(value);
        return url.protocol === 'https:'
            && (url.hostname === 'tiktok.com' || url.hostname.endsWith('.tiktok.com'));
    } catch {
        return false;
    }
}

function optionalNumber(value, min, max) {
    if (value === '' || value == null) return { value: null };
    const number = Number(value);
    if (!Number.isFinite(number) || number < min || number > max) return { error: true };
    return { value: number };
}

function normalizeCreator(body = {}) {
    const displayName = typeof body.display_name === 'string' ? body.display_name.trim() : '';
    const handle = typeof body.tiktok_handle === 'string'
        ? body.tiktok_handle.trim().replace(/^@+/, '').toLowerCase()
        : '';
    const profileUrl = typeof body.profile_url === 'string' ? body.profile_url.trim() : '';
    const height = optionalNumber(body.height_cm, 80, 250);
    const weight = optionalNumber(body.weight_kg, 20, 300);
    const clothingSize = typeof body.clothing_size === 'string' ? body.clothing_size.trim() : '';
    const styleTags = typeof body.style_tags === 'string' ? body.style_tags.trim() : '';
    const permissionStatus = body.permission_status;
    const permissionReference = typeof body.permission_reference === 'string'
        ? body.permission_reference.trim()
        : '';
    const status = body.status;

    if (!displayName || displayName.length > 120) {
        return { error: 'Tên hiển thị phải từ 1 đến 120 ký tự.' };
    }
    if (!/^[a-z0-9._]{2,100}$/.test(handle)) {
        return { error: 'Tên tài khoản TikTok không hợp lệ.' };
    }
    if (!isTikTokUrl(profileUrl)) {
        return { error: 'Liên kết hồ sơ phải là URL HTTPS của TikTok.' };
    }
    if (height.error || weight.error) {
        return { error: 'Chiều cao hoặc cân nặng nằm ngoài khoảng hợp lệ.' };
    }
    if (clothingSize.length > 40 || styleTags.length > 500) {
        return { error: 'Size hoặc nhãn phong cách quá dài.' };
    }
    if (!permissionStatuses.includes(permissionStatus) || !creatorStatuses.includes(status)) {
        return { error: 'Trạng thái creator không hợp lệ.' };
    }
    if (permissionStatus === 'approved' && !permissionReference) {
        return { error: 'Hãy ghi chú nguồn và thời điểm xác nhận quyền sử dụng creator.' };
    }
    if (permissionReference.length > 500) {
        return { error: 'Ghi chú quyền sử dụng không được quá 500 ký tự.' };
    }

    return {
        value: {
            displayName,
            handle,
            profileUrl,
            heightCm: height.value,
            weightKg: weight.value,
            clothingSize: clothingSize || null,
            styleTags: styleTags || null,
            permissionStatus,
            permissionReference: permissionReference || null,
            status,
        },
    };
}

function normalizeLook(body = {}) {
    const creatorId = validId(body.creator_id);
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const videoUrl = typeof body.video_url === 'string' ? body.video_url.trim() : '';
    const occasion = typeof body.occasion === 'string' ? body.occasion.trim() : '';
    const styleTags = typeof body.style_tags === 'string' ? body.style_tags.trim() : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
    const productSlugs = Array.isArray(body.product_slugs)
        ? [...new Set(body.product_slugs.filter((slug) => typeof slug === 'string').map((slug) => slug.trim()).filter(Boolean))]
        : [];
    const status = body.status;

    if (!creatorId) return { error: 'Vui lòng chọn creator hợp lệ.' };
    if (!title || title.length > 180) return { error: 'Tên outfit phải từ 1 đến 180 ký tự.' };
    if (!isTikTokUrl(videoUrl)) return { error: 'Liên kết video phải là URL HTTPS của TikTok.' };
    if (occasion.length > 120 || styleTags.length > 500 || notes.length > 3000) {
        return { error: 'Dịp mặc, phong cách hoặc ghi chú vượt quá độ dài cho phép.' };
    }
    if (!productSlugs.length || productSlugs.length > 12 || productSlugs.some((slug) => slug.length > 191)) {
        return { error: 'Hãy liên kết từ 1 đến 12 sản phẩm hợp lệ.' };
    }
    if (!creatorStatuses.includes(status)) return { error: 'Trạng thái outfit không hợp lệ.' };

    return {
        value: {
            creatorId,
            title,
            videoUrl,
            occasion: occasion || null,
            styleTags: styleTags || null,
            notes: notes || null,
            productSlugs,
            status,
        },
    };
}

router.get('/stylist-creators', async (req, res) => {
    try {
        const [creators] = await pool.query(`
            SELECT c.id, c.display_name, c.tiktok_handle, c.profile_url,
                c.height_cm, c.weight_kg, c.clothing_size, c.style_tags,
                c.permission_status, c.permission_reference, c.permission_verified_at,
                c.status, c.created_at, c.updated_at,
                (SELECT COUNT(*) FROM stylist_creator_looks l WHERE l.creator_id = c.id) AS look_count
            FROM stylist_creators c
            ORDER BY c.updated_at DESC, c.id DESC
        `);
        res.json(creators);
    } catch (error) {
        console.error('Lỗi tải creator Stylist:', error.message);
        res.status(500).json({ message: 'Không thể tải danh sách creator.' });
    }
});

router.post('/stylist-creators', async (req, res) => {
    const normalized = normalizeCreator(req.body);
    if (normalized.error) return res.status(400).json({ message: normalized.error });
    const creator = normalized.value;
    try {
        const [result] = await pool.query(`
            INSERT INTO stylist_creators (
                display_name, tiktok_handle, profile_url, height_cm, weight_kg,
                clothing_size, style_tags, permission_status, permission_reference,
                permission_verified_at, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, IF(? = 'approved', CURRENT_TIMESTAMP, NULL), ?)
        `, [
            creator.displayName,
            creator.handle,
            creator.profileUrl,
            creator.heightCm,
            creator.weightKg,
            creator.clothingSize,
            creator.styleTags,
            creator.permissionStatus,
            creator.permissionReference,
            creator.permissionStatus,
            creator.status,
        ]);
        res.status(201).json({ id: result.insertId, message: 'Đã thêm creator.' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Tài khoản TikTok này đã được thêm.' });
        console.error('Lỗi tạo creator Stylist:', error.message);
        res.status(500).json({ message: 'Không thể thêm creator.' });
    }
});

router.put('/stylist-creators/:id', async (req, res) => {
    const id = validId(req.params.id);
    const normalized = normalizeCreator(req.body);
    if (!id) return res.status(400).json({ message: 'Mã creator không hợp lệ.' });
    if (normalized.error) return res.status(400).json({ message: normalized.error });
    const creator = normalized.value;
    try {
        const [result] = await pool.query(`
            UPDATE stylist_creators
            SET display_name = ?, tiktok_handle = ?, profile_url = ?, height_cm = ?,
                weight_kg = ?, clothing_size = ?, style_tags = ?,
                permission_status = ?, permission_reference = ?,
                permission_verified_at = CASE
                    WHEN ? = 'approved' THEN COALESCE(permission_verified_at, CURRENT_TIMESTAMP)
                    ELSE NULL
                END,
                status = ?
            WHERE id = ?
        `, [
            creator.displayName,
            creator.handle,
            creator.profileUrl,
            creator.heightCm,
            creator.weightKg,
            creator.clothingSize,
            creator.styleTags,
            creator.permissionStatus,
            creator.permissionReference,
            creator.permissionStatus,
            creator.status,
            id,
        ]);
        if (!result.affectedRows) {
            const [[existing]] = await pool.query('SELECT id FROM stylist_creators WHERE id = ?', [id]);
            if (!existing) return res.status(404).json({ message: 'Không tìm thấy creator.' });
        }
        res.json({ message: 'Đã cập nhật creator.' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Tài khoản TikTok này đã được thêm.' });
        console.error('Lỗi cập nhật creator Stylist:', error.message);
        res.status(500).json({ message: 'Không thể cập nhật creator.' });
    }
});

router.delete('/stylist-creators/:id', async (req, res) => {
    const id = validId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Mã creator không hợp lệ.' });
    try {
        const [result] = await pool.query('DELETE FROM stylist_creators WHERE id = ?', [id]);
        if (!result.affectedRows) return res.status(404).json({ message: 'Không tìm thấy creator.' });
        res.json({ message: 'Đã xóa creator và các outfit liên quan.' });
    } catch (error) {
        console.error('Lỗi xóa creator Stylist:', error.message);
        res.status(500).json({ message: 'Không thể xóa creator.' });
    }
});

router.get('/stylist-products', async (req, res) => {
    try {
        const [products] = await pool.query(`
            SELECT p.slug AS id, p.name, c.name AS category,
                (SELECT image_url FROM product_images
                    WHERE product_id = p.id
                    ORDER BY is_primary DESC, sort_order, id LIMIT 1) AS image
            FROM products p
            LEFT JOIN categories c ON c.id = p.category_id
            WHERE p.status = 'active'
            ORDER BY p.name
            LIMIT 500
        `);
        res.json(products);
    } catch (error) {
        console.error('Lỗi tải sản phẩm cho outfit creator:', error.message);
        res.status(500).json({ message: 'Không thể tải sản phẩm cửa hàng.' });
    }
});

router.get('/stylist-looks', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT l.id, l.creator_id, l.title, l.video_url, l.occasion,
                l.style_tags, l.notes, l.status, l.created_at, l.updated_at,
                c.display_name AS creator_name, c.tiktok_handle,
                p.slug AS product_slug, p.name AS product_name, category.name AS product_category,
                (SELECT image_url FROM product_images
                    WHERE product_id = p.id
                    ORDER BY is_primary DESC, sort_order, id LIMIT 1) AS product_image
            FROM stylist_creator_looks l
            JOIN stylist_creators c ON c.id = l.creator_id
            LEFT JOIN stylist_creator_look_products lp ON lp.look_id = l.id
            LEFT JOIN products p
                ON p.slug COLLATE utf8mb4_unicode_ci = lp.product_slug COLLATE utf8mb4_unicode_ci
                AND p.status = 'active'
            LEFT JOIN categories category ON category.id = p.category_id
            ORDER BY l.updated_at DESC, l.id DESC, lp.sort_order
        `);
        const looksById = new Map();
        for (const row of rows) {
            let look = looksById.get(String(row.id));
            if (!look) {
                look = {
                    id: row.id,
                    creator_id: row.creator_id,
                    creator_name: row.creator_name,
                    tiktok_handle: row.tiktok_handle,
                    title: row.title,
                    video_url: row.video_url,
                    occasion: row.occasion,
                    style_tags: row.style_tags,
                    notes: row.notes,
                    status: row.status,
                    products: [],
                };
                looksById.set(String(row.id), look);
            }
            if (row.product_slug) {
                look.products.push({
                    id: row.product_slug,
                    name: row.product_name || 'Sản phẩm không còn trong cửa hàng',
                    category: row.product_category || '',
                    image: row.product_image || '',
                });
            }
        }
        res.json([...looksById.values()]);
    } catch (error) {
        console.error('Lỗi tải outfit creator:', error.message);
        res.status(500).json({ message: 'Không thể tải outfit creator.' });
    }
});

async function saveLook(req, res, isUpdate) {
    const id = isUpdate ? validId(req.params.id) : null;
    const normalized = normalizeLook(req.body);
    if (isUpdate && !id) return res.status(400).json({ message: 'Mã outfit không hợp lệ.' });
    if (normalized.error) return res.status(400).json({ message: normalized.error });
    const look = normalized.value;
    let connection;

    try {
        const [[creator]] = await pool.query('SELECT id FROM stylist_creators WHERE id = ?', [look.creatorId]);
        if (!creator) return res.status(400).json({ message: 'Creator đã chọn không tồn tại.' });
        const placeholders = look.productSlugs.map(() => '?').join(', ');
        const [products] = await pool.query(
            `SELECT slug FROM products WHERE status = 'active' AND slug IN (${placeholders})`,
            look.productSlugs,
        );
        if (products.length !== look.productSlugs.length) {
            return res.status(400).json({ message: 'Một hoặc nhiều sản phẩm không còn hoạt động trong cửa hàng.' });
        }

        connection = await pool.getConnection();
        await connection.beginTransaction();
        let lookId = id;
        if (isUpdate) {
            const [result] = await connection.query(`
                UPDATE stylist_creator_looks
                SET creator_id = ?, title = ?, video_url = ?, occasion = ?,
                    style_tags = ?, notes = ?, status = ?
                WHERE id = ?
            `, [
                look.creatorId,
                look.title,
                look.videoUrl,
                look.occasion,
                look.styleTags,
                look.notes,
                look.status,
                id,
            ]);
            if (!result.affectedRows) {
                const [[existing]] = await connection.query('SELECT id FROM stylist_creator_looks WHERE id = ?', [id]);
                if (!existing) {
                    await connection.rollback();
                    return res.status(404).json({ message: 'Không tìm thấy outfit.' });
                }
            }
        } else {
            const [result] = await connection.query(`
                INSERT INTO stylist_creator_looks (creator_id, title, video_url, occasion, style_tags, notes, status)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `, [
                look.creatorId,
                look.title,
                look.videoUrl,
                look.occasion,
                look.styleTags,
                look.notes,
                look.status,
            ]);
            lookId = result.insertId;
        }

        await connection.query('DELETE FROM stylist_creator_look_products WHERE look_id = ?', [lookId]);
        await connection.query(`
            INSERT INTO stylist_creator_look_products (look_id, product_slug, sort_order)
            VALUES ${look.productSlugs.map(() => '(?, ?, ?)').join(', ')}
        `, look.productSlugs.flatMap((slug, index) => [lookId, slug, index]));
        await connection.commit();
        res.status(isUpdate ? 200 : 201).json({
            id: lookId,
            message: isUpdate ? 'Đã cập nhật outfit.' : 'Đã thêm outfit.',
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error(`Lỗi ${isUpdate ? 'cập nhật' : 'tạo'} outfit creator:`, error.message);
        res.status(500).json({ message: 'Không thể lưu outfit creator.' });
    } finally {
        connection?.release();
    }
}

router.post('/stylist-looks', (req, res) => saveLook(req, res, false));
router.put('/stylist-looks/:id', (req, res) => saveLook(req, res, true));

router.delete('/stylist-looks/:id', async (req, res) => {
    const id = validId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Mã outfit không hợp lệ.' });
    try {
        const [result] = await pool.query('DELETE FROM stylist_creator_looks WHERE id = ?', [id]);
        if (!result.affectedRows) return res.status(404).json({ message: 'Không tìm thấy outfit.' });
        res.json({ message: 'Đã xóa outfit.' });
    } catch (error) {
        console.error('Lỗi xóa outfit creator:', error.message);
        res.status(500).json({ message: 'Không thể xóa outfit creator.' });
    }
});

module.exports = router;
