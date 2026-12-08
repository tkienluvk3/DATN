CREATE TABLE IF NOT EXISTS stylist_creators (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    display_name VARCHAR(120) NOT NULL,
    tiktok_handle VARCHAR(100) NOT NULL,
    profile_url VARCHAR(1000) NOT NULL,
    height_cm DECIMAL(5, 2) NULL,
    weight_kg DECIMAL(5, 2) NULL,
    clothing_size VARCHAR(40) NULL,
    style_tags VARCHAR(500) NULL,
    permission_status ENUM('pending', 'approved', 'revoked') NOT NULL DEFAULT 'pending',
    permission_reference VARCHAR(500) NULL,
    permission_verified_at DATETIME NULL,
    status ENUM('active', 'hidden') NOT NULL DEFAULT 'hidden',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY stylist_creator_handle (tiktok_handle),
    KEY stylist_creator_recommendation (permission_status, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS stylist_creator_looks (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    creator_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(180) NOT NULL,
    video_url VARCHAR(1000) NOT NULL,
    occasion VARCHAR(120) NULL,
    style_tags VARCHAR(500) NULL,
    notes TEXT NULL,
    status ENUM('active', 'hidden') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY stylist_look_creator_status (creator_id, status),
    CONSTRAINT stylist_look_creator_fk
        FOREIGN KEY (creator_id) REFERENCES stylist_creators (id)
        ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS stylist_creator_look_products (
    look_id BIGINT UNSIGNED NOT NULL,
    product_slug VARCHAR(191) NOT NULL,
    sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (look_id, product_slug),
    KEY stylist_look_product_slug (product_slug),
    CONSTRAINT stylist_look_product_look_fk
        FOREIGN KEY (look_id) REFERENCES stylist_creator_looks (id)
        ON DELETE CASCADE
) ENGINE=InnoDB;
