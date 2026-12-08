CREATE TABLE IF NOT EXISTS recommendation_logs (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NULL,
    request_context JSON NULL,
    recommended_product_ids JSON NULL,
    model_name VARCHAR(120) NULL,
    feedback ENUM('helpful', 'not_helpful') NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_recommendations_user (user_id),
    KEY idx_recommendations_created (created_at),
    CONSTRAINT fk_recommendations_user FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
