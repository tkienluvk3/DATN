CREATE TABLE IF NOT EXISTS product_styles (
    product_id BIGINT UNSIGNED NOT NULL,
    style_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (product_id, style_id),
    KEY product_styles_style (style_id),
    CONSTRAINT product_styles_product_fk
        FOREIGN KEY (product_id) REFERENCES products (id)
        ON DELETE CASCADE,
    CONSTRAINT product_styles_style_fk
        FOREIGN KEY (style_id) REFERENCES styles (id)
        ON DELETE CASCADE
) ENGINE=InnoDB;
