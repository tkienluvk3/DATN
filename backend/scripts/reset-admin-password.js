const bcrypt = require("bcryptjs");
const pool = require("../config/database");

async function resetAdminPassword() {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  const passwordBytes = Buffer.byteLength(password, "utf8");

  if (!email || !password)
    throw new Error(
      "Hãy nhập ADMIN_EMAIL và ADMIN_PASSWORD trong môi trường terminal.",
    );
  if (passwordBytes < 12 || passwordBytes > 72)
    throw new Error("Mật khẩu phải dài từ 12 đến 72 byte UTF-8.");

  const passwordHash = await bcrypt.hash(password, 12);
  const [result] = await pool.query(
    "UPDATE users SET password_hash = ? WHERE email = ? AND role = 'admin'",
    [passwordHash, email],
  );
  if (!result.affectedRows)
    throw new Error("Không tìm thấy tài khoản admin với email đó.");

  console.log("Đã cập nhật mật khẩu admin dưới dạng bcrypt hash.");
}

resetAdminPassword()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
