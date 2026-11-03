CREATE TABLE IF NOT EXISTS styles (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    slug VARCHAR(150) NOT NULL UNIQUE,
    description TEXT NULL,
    status ENUM('active', 'hidden') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ai_recommendation_settings (
    id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
    provider ENUM('openai', 'gemini') NOT NULL DEFAULT 'gemini',
    model VARCHAR(120) NOT NULL DEFAULT 'gemini-3.8-flash',
    enabled TINYINT(1) NOT NULL DEFAULT 0,
    system_prompt TEXT NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS site_settings (
    setting_key VARCHAR(80) NOT NULL PRIMARY KEY,
    setting_value TEXT NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT IGNORE INTO styles (name, slug, description) VALUES
    ('Tối giản', 'toi-gian', 'Đường nét gọn gàng, màu sắc dễ kết hợp.'),
    ('Thanh lịch', 'thanh-lich', 'Phom dáng chỉn chu cho công việc và sự kiện.'),
    ('Năng động', 'nang-dong', 'Thoải mái, linh hoạt cho nhịp sống thường ngày.'),
    ('Vintage', 'vintage', 'Cảm hứng cổ điển với điểm nhấn riêng.'),
    ('Smart casual', 'smart-casual', 'Cân bằng giữa chỉn chu và thoải mái.');

INSERT IGNORE INTO ai_recommendation_settings (id, provider, model, enabled, system_prompt)
VALUES (1, 'gemini', 'gemini-3.8-flash', 0, 'Bạn là MÂY Stylist, tư vấn trang phục thân thiện. Chỉ đề xuất sản phẩm có trong dữ liệu cửa hàng, không tự bịa giá, tồn kho hoặc size. Hỏi lần lượt những thông tin còn thiếu và cho phép khách bỏ qua số đo cơ thể.');

UPDATE ai_recommendation_settings
SET provider = 'gemini', model = 'gemini-3.8-flash'
WHERE id = 1 AND provider = 'openai' AND model = 'gpt-4o-mini' AND enabled = 0;

INSERT IGNORE INTO site_settings (setting_key, setting_value) VALUES
    ('store_name', 'MÂY'),
    ('contact_email', 'hello@may.example'),
    ('hotline', '0900000000'),
    ('address', 'Việt Nam'),
    ('currency', 'VND');

CREATE TABLE IF NOT EXISTS customer_google_accounts (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    google_sub VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_customer_google_user (user_id)
);

CREATE TABLE IF NOT EXISTS customer_profiles (
    user_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
    height_cm DECIMAL(5, 2) NULL,
    weight_kg DECIMAL(5, 2) NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stylist_conversations (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    consent_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY stylist_user_updated (user_id, updated_at)
);

CREATE TABLE IF NOT EXISTS stylist_messages (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    conversation_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    role ENUM('user', 'assistant') NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY stylist_conversation_messages (conversation_id, id),
    KEY stylist_user_messages (user_id, created_at)
);