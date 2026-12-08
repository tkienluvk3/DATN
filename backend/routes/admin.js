const express = require('express');
const pool = require('../config/database');

const router = express.Router();
const settingKeys = ['store_name', 'contact_email', 'hotline', 'address', 'currency'];

function validId(value) {
    const id = Number(value);
    return Number.isInteger(id) && id > 0 ? id : null;
}

function validDate(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}
function slugify(value) {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'phong-cach';
}

router.get('/dashboard', async (req, res) => {
    try {
        const [[commerce]] = await pool.query(`
            SELECT
                (SELECT COUNT(*) FROM products) AS products,
                (SELECT COUNT(*) FROM products WHERE status = 'active') AS active_products,
                (SELECT COUNT(*) FROM users WHERE role = 'customer') AS customers,
                (SELECT COUNT(*) FROM recommendation_logs
                    WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)) AS recommendations_30d,
                (SELECT COUNT(*) FROM recommendation_logs
                    WHERE created_at >= CURRENT_DATE) AS recommendations_today,
                (SELECT COUNT(*) FROM product_affiliate_clicks
                    WHERE clicked_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)) AS affiliate_clicks_30d,
                (SELECT COUNT(*) FROM product_affiliate_clicks
                    WHERE clicked_at >= CURRENT_DATE) AS affiliate_clicks_today,
                (SELECT COUNT(*) FROM products
                    WHERE status = 'active' AND TRIM(COALESCE(affiliate_url, '')) = '') AS products_missing_affiliate,
                (SELECT enabled FROM ai_recommendation_settings WHERE id = 1) AS ai_enabled,
                (SELECT provider FROM ai_recommendation_settings WHERE id = 1) AS ai_provider,
                (SELECT model FROM ai_recommendation_settings WHERE id = 1) AS ai_model
        `);
        const [activity] = await pool.query(`
            SELECT day,
                SUM(recommendations) AS recommendations,
                SUM(affiliate_clicks) AS affiliate_clicks
            FROM (
                SELECT DATE(created_at) AS day, COUNT(*) AS recommendations, 0 AS affiliate_clicks
                FROM recommendation_logs
                WHERE created_at >= DATE_SUB(CURRENT_DATE, INTERVAL 6 DAY)
                GROUP BY DATE(created_at)
                UNION ALL
                SELECT DATE(clicked_at) AS day, 0 AS recommendations, COUNT(*) AS affiliate_clicks
                FROM product_affiliate_clicks
                WHERE clicked_at >= DATE_SUB(CURRENT_DATE, INTERVAL 6 DAY)
                GROUP BY DATE(clicked_at)
            ) AS daily_activity
            GROUP BY day
            ORDER BY day
        `);
        const [topAffiliateProducts] = await pool.query(`
            SELECT p.id, p.name, COUNT(c.id) AS click_count,
                MAX(c.clicked_at) AS last_clicked_at
            FROM product_affiliate_clicks c
            JOIN products p ON p.id = c.product_id AND p.status = 'active'
            WHERE c.clicked_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
            GROUP BY p.id, p.name
            ORDER BY click_count DESC, last_clicked_at DESC
            LIMIT 5
        `);

        res.json({ commerce, activity, topAffiliateProducts });
    } catch (error) {
        console.error('Lỗi tải dashboard:', error.message);
        res.status(500).json({ message: 'Không thể tải dashboard.' });
    }
});

router.get('/categories', async (req, res) => {
    try {
        const [categories] = await pool.query(`
            SELECT c.id, c.parent_id, c.name, c.slug, c.description, c.image_url, c.status,
                COUNT(p.id) AS product_count
            FROM categories c LEFT JOIN products p ON p.category_id = c.id
            GROUP BY c.id ORDER BY c.name
        `);
        res.json(categories);
    } catch (error) {
        console.error('Lỗi tải danh mục:', error.message);
        res.status(500).json({ message: 'Không thể tải danh mục.' });
    }
});

router.put('/categories/:id', async (req, res) => {
    const id = validId(req.params.id);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const status = req.body?.status;
    if (!id) return res.status(400).json({ message: 'Mã danh mục không hợp lệ.' });
    if (!name || name.length > 120 || !['active', 'hidden'].includes(status)) {
        return res.status(400).json({ message: 'Tên hoặc trạng thái danh mục không hợp lệ.' });
    }
    try {
        const [result] = await pool.query('UPDATE categories SET name = ?, status = ? WHERE id = ?', [name, status, id]);
        if (!result.affectedRows) {
            const [[category]] = await pool.query('SELECT id FROM categories WHERE id = ?', [id]);
            if (!category) return res.status(404).json({ message: 'Không tìm thấy danh mục.' });
        }
        res.json({ message: 'Đã cập nhật danh mục.' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Tên danh mục đã tồn tại.' });
        console.error('Lỗi cập nhật danh mục:', error.message);
        res.status(500).json({ message: 'Không thể cập nhật danh mục.' });
    }
});

router.delete('/categories/:id', async (req, res) => {
    const id = validId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Mã danh mục không hợp lệ.' });
    try {
        const [result] = await pool.query('DELETE FROM categories WHERE id = ?', [id]);
        if (!result.affectedRows) return res.status(404).json({ message: 'Không tìm thấy danh mục.' });
        res.json({ message: 'Đã xóa danh mục.' });
    } catch (error) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2') return res.status(409).json({ message: 'Danh mục đang có sản phẩm. Hãy ẩn danh mục thay vì xóa.' });
        console.error('Lỗi xóa danh mục:', error.message);
        res.status(500).json({ message: 'Không thể xóa danh mục.' });
    }
});

router.get('/styles', async (req, res) => {
    try {
        const [styles] = await pool.query('SELECT id, name, slug, description, status FROM styles ORDER BY name');
        res.json(styles);
    } catch (error) {
        console.error('Lỗi tải phong cách:', error.message);
        res.status(500).json({ message: 'Không thể tải phong cách.' });
    }
});

router.post('/styles', async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    if (!name || name.length > 120) return res.status(400).json({ message: 'Tên phong cách phải từ 1 đến 120 ký tự.' });
    try {
        const slug = slugify(name);
        const [result] = await pool.query('INSERT INTO styles (name, slug, description) VALUES (?, ?, ?)', [name, slug, description || null]);
        res.status(201).json({ id: result.insertId, name, slug, description, status: 'active' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Phong cách này đã tồn tại.' });
        console.error('Lỗi tạo phong cách:', error.message);
        res.status(500).json({ message: 'Không thể tạo phong cách.' });
    }
});

router.put('/styles/:id', async (req, res) => {
    const id = validId(req.params.id);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const status = req.body?.status;
    if (!id) return res.status(400).json({ message: 'Mã phong cách không hợp lệ.' });
    if (!name || name.length > 120 || !['active', 'hidden'].includes(status)) return res.status(400).json({ message: 'Thông tin phong cách không hợp lệ.' });
    try {
        const [result] = await pool.query('UPDATE styles SET name = ?, slug = ?, description = ?, status = ? WHERE id = ?', [name, slugify(name), description || null, status, id]);
        if (!result.affectedRows) {
            const [[style]] = await pool.query('SELECT id FROM styles WHERE id = ?', [id]);
            if (!style) return res.status(404).json({ message: 'Không tìm thấy phong cách.' });
        }
        res.json({ message: 'Đã cập nhật phong cách.' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Tên phong cách đã tồn tại.' });
        console.error('Lỗi cập nhật phong cách:', error.message);
        res.status(500).json({ message: 'Không thể cập nhật phong cách.' });
    }
});

router.delete('/styles/:id', async (req, res) => {
    const id = validId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Mã phong cách không hợp lệ.' });
    try {
        const [result] = await pool.query('DELETE FROM styles WHERE id = ?', [id]);
        if (!result.affectedRows) return res.status(404).json({ message: 'Không tìm thấy phong cách.' });
        res.json({ message: 'Đã xóa phong cách.' });
    } catch (error) {
        console.error('Lỗi xóa phong cách:', error.message);
        res.status(500).json({ message: 'Không thể xóa phong cách.' });
    }
});

router.get('/users', async (req, res) => {
    const search = typeof req.query.search === 'string' ? `%${req.query.search.trim().slice(0, 100)}%` : '%';
    try {
        const [users] = await pool.query(`
            SELECT u.id, u.full_name, u.email, u.phone, u.status, u.created_at,
                COUNT(DISTINCT o.id) AS order_count,
                COALESCE(SUM(CASE WHEN o.order_status = 'completed' THEN o.total_amount ELSE 0 END), 0) AS lifetime_value
            FROM users u LEFT JOIN orders o ON o.user_id = u.id
            WHERE u.role = 'customer' AND (u.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)
            GROUP BY u.id ORDER BY u.created_at DESC LIMIT 250
        `, [search, search, search]);
        res.json(users);
    } catch (error) {
        console.error('Lỗi tải khách hàng:', error.message);
        res.status(500).json({ message: 'Không thể tải khách hàng.' });
    }
});

router.patch('/users/:id/status', async (req, res) => {
    const id = validId(req.params.id);
    const status = req.body?.status;
    if (!id) return res.status(400).json({ message: 'Mã người dùng không hợp lệ.' });
    if (!['active', 'blocked'].includes(status)) return res.status(400).json({ message: 'Trạng thái người dùng không hợp lệ.' });
    try {
        const [result] = await pool.query("UPDATE users SET status = ? WHERE id = ? AND role = 'customer'", [status, id]);
        if (!result.affectedRows) {
            const [[user]] = await pool.query("SELECT id FROM users WHERE id = ? AND role = 'customer'", [id]);
            if (!user) return res.status(404).json({ message: 'Không tìm thấy khách hàng.' });
        }
        res.json({ message: status === 'blocked' ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.' });
    } catch (error) {
        console.error('Lỗi cập nhật khách hàng:', error.message);
        res.status(500).json({ message: 'Không thể cập nhật khách hàng.' });
    }
});

router.get('/affiliates', async (req, res) => {
    try {
        const [partners] = await pool.query(`
            SELECT p.id, p.name, p.website_url, p.tracking_template, p.status, p.created_at,
                COUNT(DISTINCT l.id) AS link_count,
                COALESCE(SUM(clicks.click_count), 0) AS click_count,
                COALESCE(SUM(conversions.conversion_count), 0) AS conversion_count,
                COALESCE(SUM(conversions.commission_total), 0) AS commission_total
            FROM affiliate_partners p
            LEFT JOIN affiliate_links l ON l.partner_id = p.id
            LEFT JOIN (SELECT affiliate_link_id, COUNT(*) AS click_count FROM affiliate_clicks GROUP BY affiliate_link_id) clicks ON clicks.affiliate_link_id = l.id
            LEFT JOIN (SELECT affiliate_link_id, COUNT(*) AS conversion_count, SUM(commission_amount) AS commission_total FROM affiliate_conversions GROUP BY affiliate_link_id) conversions ON conversions.affiliate_link_id = l.id
            GROUP BY p.id ORDER BY p.created_at DESC
        `);
        res.json(partners);
    } catch (error) {
        console.error('Lỗi tải affiliate:', error.message);
        res.status(500).json({ message: 'Không thể tải đối tác affiliate.' });
    }
});

router.get('/affiliate-product-clicks', async (req, res) => {
    try {
        const [products] = await pool.query(`
            SELECT p.id, p.name, p.slug, p.affiliate_url,
                COUNT(c.id) AS click_count,
                MAX(c.clicked_at) AS last_clicked_at
            FROM products p
            LEFT JOIN product_affiliate_clicks c ON c.product_id = p.id
            WHERE p.affiliate_url IS NOT NULL AND p.affiliate_url <> ''
            GROUP BY p.id, p.name, p.slug, p.affiliate_url
            ORDER BY click_count DESC, p.name
        `);
        res.json(products);
    } catch (error) {
        console.error('Lỗi tải lượt click affiliate sản phẩm:', error.message);
        res.status(500).json({ message: 'Không thể tải thống kê click sản phẩm.' });
    }
});

router.post('/affiliates', async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const websiteUrl = typeof req.body?.website_url === 'string' ? req.body.website_url.trim() : '';
    const trackingTemplate = typeof req.body?.tracking_template === 'string' ? req.body.tracking_template.trim() : '';
    if (!name || name.length > 180) return res.status(400).json({ message: 'Tên đối tác phải từ 1 đến 180 ký tự.' });
    try {
        const [result] = await pool.query('INSERT INTO affiliate_partners (name, website_url, tracking_template, status) VALUES (?, ?, ?, \'active\')', [name, websiteUrl || null, trackingTemplate || null]);
        res.status(201).json({ id: result.insertId, name, website_url: websiteUrl, tracking_template: trackingTemplate, status: 'active' });
    } catch (error) {
        console.error('Lỗi tạo đối tác affiliate:', error.message);
        res.status(500).json({ message: 'Không thể tạo đối tác affiliate.' });
    }
});

router.patch('/affiliates/:id/status', async (req, res) => {
    const id = validId(req.params.id);
    const status = req.body?.status;
    if (!id) return res.status(400).json({ message: 'Mã đối tác không hợp lệ.' });
    if (!['active', 'inactive'].includes(status)) return res.status(400).json({ message: 'Trạng thái đối tác không hợp lệ.' });
    try {
        const [result] = await pool.query('UPDATE affiliate_partners SET status = ? WHERE id = ?', [status, id]);
        if (!result.affectedRows) {
            const [[partner]] = await pool.query('SELECT id FROM affiliate_partners WHERE id = ?', [id]);
            if (!partner) return res.status(404).json({ message: 'Không tìm thấy đối tác.' });
        }
        res.json({ message: 'Đã cập nhật trạng thái đối tác.' });
    } catch (error) {
        console.error('Lỗi cập nhật affiliate:', error.message);
        res.status(500).json({ message: 'Không thể cập nhật đối tác affiliate.' });
    }
});

router.get('/ai-settings', async (req, res) => {
    try {
        const [[settings]] = await pool.query('SELECT id, provider, model, enabled, system_prompt, updated_at FROM ai_recommendation_settings WHERE id = 1');
        const [[metrics]] = await pool.query(`
            SELECT COUNT(*) AS total_requests,
                SUM(created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)) AS requests_30d,
                SUM(feedback = 'helpful') AS helpful,
                SUM(feedback = 'not_helpful') AS not_helpful
            FROM recommendation_logs
        `);
        res.json({
            settings,
            metrics,
            keyConfigured: Boolean(settings?.provider === 'gemini' ? process.env.GEMINI_API_KEY : process.env.OPENAI_API_KEY),
        });
    } catch (error) {
        console.error('Lỗi tải cấu hình AI:', error.message);
        res.status(500).json({ message: 'Không thể tải cấu hình AI.' });
    }
});

router.put('/ai-settings', async (req, res) => {
    const provider = req.body?.provider;
    const model = typeof req.body?.model === 'string' ? req.body.model.trim() : '';
    const systemPrompt = typeof req.body?.system_prompt === 'string' ? req.body.system_prompt.trim() : '';
    const enabled = req.body?.enabled ? 1 : 0;
    if (!['openai', 'gemini'].includes(provider)) return res.status(400).json({ message: 'Nhà cung cấp AI không hợp lệ.' });
    if (!model || model.length > 120 || !systemPrompt || systemPrompt.length > 12000) return res.status(400).json({ message: 'Model hoặc hướng dẫn AI không hợp lệ.' });
    if (enabled && !(provider === 'gemini' ? process.env.GEMINI_API_KEY : process.env.OPENAI_API_KEY)) {
        return res.status(400).json({ message: `Chưa cấu hình ${provider === 'gemini' ? 'GEMINI_API_KEY' : 'OPENAI_API_KEY'} trong backend environment.` });
    }
    try {
        await pool.query(`
            INSERT INTO ai_recommendation_settings (id, provider, model, enabled, system_prompt)
            VALUES (1, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE provider = VALUES(provider), model = VALUES(model), enabled = VALUES(enabled), system_prompt = VALUES(system_prompt)
        `, [provider, model, enabled, systemPrompt]);
        res.json({ message: 'Đã lưu cấu hình hệ thống gợi ý AI.' });
    } catch (error) {
        console.error('Lỗi lưu cấu hình AI:', error.message);
        res.status(500).json({ message: 'Không thể lưu cấu hình AI.' });
    }
});

router.get('/reports', async (req, res) => {
    const from = req.query.from;
    const to = req.query.to;
    if (!validDate(from) || !validDate(to) || from > to) return res.status(400).json({ message: 'Khoảng ngày báo cáo không hợp lệ.' });
    try {
        const [daily] = await pool.query(`
            SELECT DATE(created_at) AS day, COUNT(*) AS orders_count,
                SUM(CASE WHEN order_status NOT IN ('cancelled', 'returned') THEN total_amount ELSE 0 END) AS revenue
            FROM orders WHERE created_at >= ? AND created_at < DATE_ADD(?, INTERVAL 1 DAY)
            GROUP BY DATE(created_at) ORDER BY day
        `, [from, to]);
        const [statuses] = await pool.query(`
            SELECT order_status, COUNT(*) AS orders_count FROM orders
            WHERE created_at >= ? AND created_at < DATE_ADD(?, INTERVAL 1 DAY)
            GROUP BY order_status ORDER BY orders_count DESC
        `, [from, to]);
        const [topProducts] = await pool.query(`
            SELECT oi.product_name, SUM(oi.quantity) AS quantity, SUM(oi.subtotal) AS revenue
            FROM order_items oi JOIN orders o ON o.id = oi.order_id
            WHERE o.created_at >= ? AND o.created_at < DATE_ADD(?, INTERVAL 1 DAY)
                AND o.order_status NOT IN ('cancelled', 'returned')
            GROUP BY oi.product_name ORDER BY quantity DESC LIMIT 10
        `, [from, to]);
        res.json({ daily, statuses, topProducts });
    } catch (error) {
        console.error('Lỗi tải báo cáo:', error.message);
        res.status(500).json({ message: 'Không thể tải báo cáo.' });
    }
});

router.get('/settings', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT setting_key, setting_value FROM site_settings');
        res.json(Object.fromEntries(rows.map((row) => [row.setting_key, row.setting_value])));
    } catch (error) {
        console.error('Lỗi tải thiết lập:', error.message);
        res.status(500).json({ message: 'Không thể tải thiết lập hệ thống.' });
    }
});

router.put('/settings', async (req, res) => {
    const values = req.body || {};
    const entries = settingKeys.filter((key) => typeof values[key] === 'string').map((key) => [key, values[key].trim().slice(0, 500)]);
    if (entries.some(([, value]) => !value)) return res.status(400).json({ message: 'Các thiết lập không được để trống.' });
    try {
        for (const [key, value] of entries) {
            await pool.query(`
                INSERT INTO site_settings (setting_key, setting_value) VALUES (?, ?)
                ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)
            `, [key, value]);
        }
        res.json({ message: 'Đã lưu thiết lập hệ thống.' });
    } catch (error) {
        console.error('Lỗi lưu thiết lập:', error.message);
        res.status(500).json({ message: 'Không thể lưu thiết lập hệ thống.' });
    }
});

module.exports = router;