const fs = require('node:fs');
const path = require('node:path');
const pool = require('../config/database');

async function migrate() {
    const migrationPath = path.join(__dirname, '..', 'migrations', '001_admin_management.sql');
    const statements = fs.readFileSync(migrationPath, 'utf8').split(';').map((statement) => statement.trim()).filter(Boolean);
    for (const statement of statements) await pool.query(statement);
    console.log('Đã khởi tạo bảng dữ liệu quản trị, khách hàng và Stylist.');
}

migrate().catch((error) => {
    console.error('Không thể chạy migration:', error.message);
    process.exitCode = 1;
}).finally(() => pool.end());