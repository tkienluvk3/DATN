const express = require('express');
const pool = require('../config/database');

const router = express.Router();

function isSafeAffiliateUrl(value) {
    if (typeof value !== 'string' || value.length > 2048) return false;
    try {
        const url = new URL(value);
        return url.protocol === 'https:' && !url.username && !url.password;
    } catch {
        return false;
    }
}

router.get('/products/:slug/click', async (req, res) => {
    const slug = typeof req.params.slug === 'string' ? req.params.slug.trim() : '';
    if (!slug || slug.length > 191) {
        return res.status(400).json({ message: 'Mã sản phẩm không hợp lệ.' });
    }

    try {
        const [[product]] = await pool.query(`
            SELECT id, affiliate_url
            FROM products
            WHERE slug = ? AND status = 'active'
            LIMIT 1
        `, [slug]);
        if (!product || !product.affiliate_url) {
            return res.status(404).json({ message: 'Sản phẩm chưa có liên kết mua hàng.' });
        }
        if (!isSafeAffiliateUrl(product.affiliate_url)) {
            console.error('Sản phẩm có affiliate URL không hợp lệ:', product.id);
            return res.status(500).json({ message: 'Liên kết mua hàng của sản phẩm không hợp lệ.' });
        }

        await pool.query(
            'INSERT INTO product_affiliate_clicks (product_id) VALUES (?)',
            [product.id],
        );
        res.redirect(302, product.affiliate_url);
    } catch (error) {
        console.error('Lỗi ghi nhận click affiliate sản phẩm:', error.message);
        res.status(500).json({ message: 'Không thể ghi nhận lượt chuyển tới cửa hàng.' });
    }
});

module.exports = router;
