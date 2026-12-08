import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_URL } from "../../utils/adminApi.js";

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Không thể đăng nhập.");
      localStorage.setItem("may_admin_token", data.token);
      localStorage.setItem("may_admin_profile", JSON.stringify(data.admin));
      navigate("/admin", { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="admin-login-page">
      <form className="admin-login-panel" onSubmit={submit}>
        <a className="admin-brand" href="/" aria-label="MÂY, về cửa hàng">
          <span className="admin-brand-mark">M</span>
          <span>
            <strong>MÂY</strong>
            <small>QUẢN TRỊ CỬA HÀNG</small>
          </span>
        </a>
        <p className="admin-eyebrow">KHU VỰC QUẢN TRỊ</p>
        <h1>Đăng nhập</h1>
        <p className="admin-page-subtitle">
          Sử dụng tài khoản quản trị đã được cấp.
        </p>
        {error && (
          <div className="admin-alert is-error" role="alert">
            {error}
          </div>
        )}
        <label className="admin-form-field">
          <span>Email</span>
          <input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label className="admin-form-field">
          <span>Mật khẩu</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>
        <button
          className="admin-button admin-button-primary"
          type="submit"
          disabled={loading}
        >
          {loading ? "Đang xác thực..." : "Đăng nhập quản trị"}
        </button>
      </form>
    </main>
  );
}
