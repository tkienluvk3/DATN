import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { API_URL } from "../../utils/adminApi.js";

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export default function CustomerLoginPage() {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const googleButton = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const requestedPath = new URLSearchParams(location.search).get("next");
  const nextPath = ["/stylist", "/tai-khoan"].includes(requestedPath)
    ? requestedPath
    : "/tai-khoan";

  const completeLogin = useCallback(
    async (result) => {
      localStorage.setItem("may_customer_token", result.token);
      localStorage.setItem(
        "may_customer_profile",
        JSON.stringify(result.customer),
      );
      navigate(nextPath, { replace: true });
    },
    [navigate, nextPath],
  );

  async function submit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const registering = mode === "register";
      const response = await fetch(
        `${API_URL}/api/customer/${registering ? "register" : "login"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(registering ? { name } : {}),
            email,
            password,
          }),
        },
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(result.message || "Không thể đăng nhập.");
      await completeLogin(result);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (mode !== "login" || !googleClientId || !googleButton.current)
      return undefined;
    let active = true;
    const renderGoogleButton = () => {
      if (!active || !window.google?.accounts?.id || !googleButton.current)
        return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async ({ credential }) => {
          setLoading(true);
          setError("");
          try {
            const response = await fetch(`${API_URL}/api/customer/google`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ credential }),
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok)
              throw new Error(result.message || "Không thể đăng nhập Google.");
            await completeLogin(result);
          } catch (requestError) {
            setError(requestError.message);
          } finally {
            setLoading(false);
          }
        },
      });
      window.google.accounts.id.renderButton(googleButton.current, {
        theme: "outline",
        size: "large",
        shape: "rectangular",
        text: "continue_with",
        width: 320,
      });
    };

    const existingScript = document.querySelector(
      "script[data-google-identity]",
    );
    if (window.google?.accounts?.id) renderGoogleButton();
    else if (existingScript)
      existingScript.addEventListener("load", renderGoogleButton, {
        once: true,
      });
    else {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.dataset.googleIdentity = "true";
      script.addEventListener("load", renderGoogleButton, { once: true });
      script.addEventListener(
        "error",
        () => {
          if (active) setError("Không thể tải đăng nhập Google.");
        },
        { once: true },
      );
      document.head.appendChild(script);
    }
    return () => {
      active = false;
    };
  }, [completeLogin, mode]);

  return (
    <main className="customer-auth-page">
      <section className="customer-auth-art">
        <Link className="wordmark" to="/" aria-label="MÂY trang chủ">
          MÂY<span>.</span>
        </Link>
        <div>
          <p className="eyebrow">MÂY · PHONG CÁCH CỦA BẠN</p>
          <h1>
            Một góc nhỏ
            <br />
            <em>dành riêng cho bạn.</em>
          </h1>
          <p>
            Lưu cuộc trò chuyện, quản lý thông tin và tìm những bộ đồ khiến bạn
            thấy là chính mình.
          </p>
        </div>
        <span className="customer-auth-art-note">MẶC ĐIỀU BẠN CẢM THẤY.</span>
      </section>
      <section className="customer-auth-content">
        <Link className="customer-auth-back" to="/">
          ← Về cửa hàng
        </Link>
        <div className="customer-auth-panel">
          <p className="eyebrow">
            {mode === "login" ? "CHÀO MỪNG BẠN TRỞ LẠI" : "TẠO TÀI KHOẢN MÂY"}
          </p>
          <h2>
            {mode === "login" ? "Đăng nhập" : "Bắt đầu từ đây"}
            <em>.</em>
          </h2>
          <p className="customer-auth-description">
            Dùng tài khoản khách hàng để xem hồ sơ và trò chuyện riêng với MÂY
            Stylist.
          </p>
          {error && (
            <p className="stylist-error" role="alert">
              {error}
            </p>
          )}
          <form className="customer-auth-form" onSubmit={submit}>
            {mode === "register" && (
              <label>
                Họ và tên
                <input
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  maxLength={150}
                />
              </label>
            )}
            <label>
              Email
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label>
              Mật khẩu
              <input
                type="password"
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength={8}
              />
            </label>
            <button
              className="button button-dark"
              type="submit"
              disabled={loading}
            >
              {loading
                ? "Đang xác thực..."
                : mode === "login"
                  ? "Đăng nhập tài khoản"
                  : "Tạo tài khoản"}
            </button>
          </form>
          <button
            className="customer-auth-switch"
            type="button"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError("");
            }}
          >
            {mode === "login"
              ? "Chưa có tài khoản? Đăng ký"
              : "Đã có tài khoản? Đăng nhập"}
          </button>
          {mode === "login" && googleClientId && (
            <>
              <div className="customer-auth-divider">
                <span>hoặc</span>
              </div>
              <div className="customer-google-button" ref={googleButton} />
            </>
          )}
          <p className="customer-auth-admin">
            Bạn quản trị cửa hàng?{" "}
            <Link to="/admin/login">Đăng nhập quản trị</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
