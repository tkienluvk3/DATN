const bcrypt = require("bcryptjs");
const pool = require("../config/database");

async function createAdmin() {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  const name = (process.env.ADMIN_NAME || "Quản trị viên").trim();

  if (!email || !password)
    throw new Error(
      "Hãy đặt ADMIN_EMAIL và ADMIN_PASSWORD trong môi trường terminal rồi chạy lại.",
    );
  if (password.length < 12)
    throw new Error("Mật khẩu quản trị phải có ít nhất 12 ký tự.");

  const [existing] = await pool.query(
    "SELECT id FROM users WHERE email = ? LIMIT 1",
    [email],
  );
  if (existing.length)
    throw new Error(
      "Email đã tồn tại; script không tự đổi quyền hoặc mật khẩu tài khoản hiện có.",
    );

  const passwordHash = await bcrypt.hash(password, 12);
  await pool.query(
    "INSERT INTO users (full_name, email, password_hash, role, status) VALUES (?, ?, ?, 'admin', 'active')",
    [name, email, passwordHash],
  );
  console.log("Đã tạo tài khoản admin. Mật khẩu không được in ra.");
}

createAdmin()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
