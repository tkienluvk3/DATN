const fs = require('node:fs');
const path = require('node:path');
const pool = require('../config/database');

async function migrate() {
    const migrationDirectory = path.join(__dirname, '..', 'migrations');
    const migrationFiles = [
        '001_admin_management.sql',
        '002_stylist_creator_looks.sql',
        '003_product_affiliate_clicks.sql',
        '004_product_styles.sql',
        '005_recommendation_logs.sql',
    ];
    for (const file of migrationFiles) {
        const migrationPath = path.join(migrationDirectory, file);
        const statements = fs.readFileSync(migrationPath, 'utf8')
            .split(';')
            .map((statement) => statement.trim())
            .filter(Boolean);
        for (const statement of statements) await pool.query(statement);
    }
    const [columns] = await pool.query(`
        SELECT COLUMN_NAME
        FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
            AND TABLE_NAME = 'products'
            AND COLUMN_NAME = 'affiliate_url'
    `);
    if (!columns.length) {
        await pool.query('ALTER TABLE products ADD COLUMN affiliate_url VARCHAR(2048) NULL');
    }
    for (const [columnName, definition] of [
        ['size', 'VARCHAR(80) NULL'],
        ['color', 'VARCHAR(80) NULL'],
    ]) {
        const [variantColumns] = await pool.query(`
            SELECT COLUMN_NAME
            FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE()
                AND TABLE_NAME = 'product_variants'
                AND COLUMN_NAME = ?
        `, [columnName]);
        if (!variantColumns.length) {
            await pool.query(`ALTER TABLE product_variants ADD COLUMN ${columnName} ${definition}`);
        }
    }
    console.log('Đã khởi tạo dữ liệu quản trị, Stylist, creator, affiliate, phong cách, biến thể sản phẩm và nhật ký gợi ý.');
}

migrate().catch((error) => {
    console.error('Không thể chạy migration:', error.message);
    process.exitCode = 1;
}).finally(() => pool.end());