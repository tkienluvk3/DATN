CREATE TABLE IF NOT EXISTS product_affiliate_clicks (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    product_id BIGINT UNSIGNED NOT NULL,
    clicked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY product_affiliate_clicks_product_date (product_id, clicked_at)
) ENGINE=InnoDB;
