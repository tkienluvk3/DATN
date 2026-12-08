const express = require('express');

const router = express.Router();
const attemptWindowMs = 15 * 60 * 1000;
const maxAttemptsPerWindow = 5;
const maxImageBytes = 4 * 1024 * 1024;
const attemptsByIp = new Map();

function isImageDataUri(value) {
    if (typeof value !== 'string') return false;
    const match = value.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/i);
    if (!match) return false;
    return Buffer.from(match[2], 'base64').length <= maxImageBytes;
}

function isRemoteImageUrl(value) {
    if (typeof value !== 'string' || value.length > 2048) return false;
    try {
        const url = new URL(value);
        return url.protocol === 'https:'
            && !url.username
            && !url.password
            && url.hostname.includes('.')
            && !url.hostname.endsWith('.local');
    } catch {
        return false;
    }
}

function pruneAttempts(now) {
    for (const [ip, timestamps] of attemptsByIp) {
        const recent = timestamps.filter((timestamp) => now - timestamp < attemptWindowMs);
        if (recent.length) attemptsByIp.set(ip, recent);
        else attemptsByIp.delete(ip);
    }
}

function hasApiKey(res) {
    if (process.env.FASHN_API_KEY) return true;
    res.status(503).json({ message: 'Máy chủ chưa cấu hình FASHN_API_KEY để bật tính năng thử đồ.' });
    return false;
}

async function fashnRequest(path, options = {}) {
    const response = await fetch(`https://api.fashn.ai${path}`, {
        ...options,
        headers: {
            Authorization: `Bearer ${process.env.FASHN_API_KEY}`,
            ...options.headers,
        },
        signal: AbortSignal.timeout(30000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const message = typeof data.message === 'string'
            ? data.message
            : typeof data.error === 'string' ? data.error : 'Nhà cung cấp thử đồ chưa xử lý được yêu cầu.';
        const error = new Error(message);
        error.status = response.status;
        throw error;
    }
    return data;
}

router.post('/', async (req, res) => {
    const { modelImage, garmentImage, category, consent } = req.body || {};
    if (!isImageDataUri(modelImage)) {
        return res.status(400).json({ message: 'Ảnh của bạn phải là JPEG, PNG hoặc WebP và không quá 4 MB.' });
    }
    if (!isImageDataUri(garmentImage) && !isRemoteImageUrl(garmentImage)) {
        return res.status(400).json({ message: 'Ảnh sản phẩm không hợp lệ. Hãy tải ảnh sản phẩm lên hoặc dùng ảnh HTTPS công khai.' });
    }
    if (!['auto', 'tops', 'bottoms', 'one-pieces'].includes(category)) {
        return res.status(400).json({ message: 'Loại trang phục không hợp lệ.' });
    }
    if (consent !== true) {
        return res.status(400).json({ message: 'Bạn cần xác nhận đồng ý gửi ảnh tới nhà cung cấp AI trước khi thử đồ.' });
    }
    if (!hasApiKey(res)) return;

    const now = Date.now();
    pruneAttempts(now);
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const attempts = attemptsByIp.get(clientIp) || [];
    if (attempts.length >= maxAttemptsPerWindow) {
        return res.status(429).json({ message: 'Bạn đã dùng hết lượt thử đồ tạm thời. Vui lòng thử lại sau 15 phút.' });
    }
    attempts.push(now);
    attemptsByIp.set(clientIp, attempts);

    try {
        const prediction = await fashnRequest('/v1/run', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model_name: 'tryon-v1.6',
                inputs: {
                    model_image: modelImage,
                    garment_image: garmentImage,
                    category,
                    mode: 'balanced',
                    num_samples: 1,
                    output_format: 'jpeg',
                    return_base64: true,
                },
            }),
        });
        if (typeof prediction.id !== 'string' || !/^[A-Za-z0-9-]{1,100}$/.test(prediction.id)) {
            console.error('FASHN returned an invalid try-on prediction ID.');
            return res.status(502).json({ message: 'Nhà cung cấp thử đồ trả về phản hồi không hợp lệ.' });
        }
        res.status(202).json({ id: prediction.id, status: 'processing' });
    } catch (error) {
        console.error('FASHN try-on request failed:', error.message);
        res.status(502).json({ message: 'Không thể bắt đầu thử đồ lúc này. Vui lòng thử lại sau.' });
    }
});

router.get('/:id', async (req, res) => {
    if (!/^[A-Za-z0-9-]{1,100}$/.test(req.params.id)) {
        return res.status(400).json({ message: 'Mã yêu cầu thử đồ không hợp lệ.' });
    }
    if (!hasApiKey(res)) return;

    try {
        const prediction = await fashnRequest(`/v1/status/${encodeURIComponent(req.params.id)}`);
        const result = {
            id: prediction.id,
            status: prediction.status,
        };
        if (prediction.status === 'completed') {
            if (!Array.isArray(prediction.output) || typeof prediction.output[0] !== 'string') {
                console.error('FASHN completed a try-on without returning an image.');
                return res.status(502).json({ message: 'Nhà cung cấp thử đồ không trả về ảnh kết quả.' });
            }
            result.image = prediction.output[0];
        } else if (prediction.status === 'failed') {
            result.message = typeof prediction.error?.message === 'string'
                ? prediction.error.message
                : 'Không thể tạo ảnh thử đồ với ảnh đã chọn.';
        }
        res.json(result);
    } catch (error) {
        console.error('FASHN try-on status request failed:', error.message);
        res.status(502).json({ message: 'Không thể kiểm tra tiến trình thử đồ lúc này.' });
    }
});

module.exports = router;
