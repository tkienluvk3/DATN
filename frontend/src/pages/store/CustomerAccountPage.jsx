import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../../components/Icon.jsx";
import {
  customerRequest,
  clearCustomerSession,
} from "../../utils/customerApi.js";
import { formatPrice } from "../../utils/formatPrice.js";

const statusNames = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  processing: "Đang chuẩn bị",
  shipping: "Đang giao",
  delivered: "Đã giao",
  completed: "Hoàn tất",
  cancelled: "Đã hủy",
  returned: "Đã hoàn trả",
};

function displayDate(value) {
  return new Date(value).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export default function CustomerAccountPage() {
  const [profile, setProfile] = useState(null);
  const [orders, setOrders] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    Promise.all([
      customerRequest("/api/customer/me"),
      customerRequest("/api/customer/orders"),
      customerRequest("/api/customer/stylist/conversations"),
    ])
      .then(([customer, customerOrders, history]) => {
        if (!active) return;
        setProfile({
          ...customer,
          height_cm: customer.height_cm ?? "",
          weight_kg: customer.weight_kg ?? "",
          phone: customer.phone || "",
        });
        setOrders(customerOrders);
        setConversations(history);
      })
      .catch((requestError) => {
        if (!active) return;
        if (
          requestError.message.includes("Phiên") ||
          requestError.message.includes("đăng nhập")
        ) {
          clearCustomerSession();
          navigate("/dang-nhap?next=%2Ftai-khoan", { replace: true });
        } else setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  function updateField(field, value) {
    setProfile((current) => ({ ...current, [field]: value }));
  }

  async function saveProfile(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await customerRequest("/api/customer/profile", {
        method: "PUT",
        body: JSON.stringify({
          name: profile.name,
          phone: profile.phone,
          height_cm: profile.height_cm,
          weight_kg: profile.weight_kg,
        }),
      });
      setNotice("Thông tin tài khoản đã được cập nhật.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  function logout() {
    clearCustomerSession();
    navigate("/dang-nhap", { replace: true });
  }

  if (loading)
    return (
      <main className="customer-account-page">
        <p className="customer-page-state">Đang tải tài khoản...</p>
      </main>
    );
  if (!profile) {
    return (
      <main className="customer-account-page">
        <section className="customer-empty-state">
          <p className="eyebrow">TÀI KHOẢN MÂY</p>
          <h1>Đăng nhập để xem góc riêng của bạn.</h1>
          <Link
            className="button button-dark"
            to="/dang-nhap?next=%2Ftai-khoan"
          >
            Đăng nhập
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="customer-account-page">
      <header className="customer-page-heading">
        <div>
          <p className="eyebrow">KHÔNG GIAN RIÊNG · MÂY</p>
          <h1>
            Tài khoản của bạn<em>.</em>
          </h1>
          <p>
            Quản lý thông tin, đơn hàng và những cuộc trò chuyện cùng Stylist.
          </p>
        </div>
        <button
          className="customer-logout-button"
          type="button"
          onClick={logout}
        >
          Đăng xuất
        </button>
      </header>
      <div className="customer-account-grid">
        <section className="customer-account-card customer-profile-card">
          <div className="customer-card-heading">
            <span className="customer-card-icon">
              <Icon name="user" />
            </span>
            <div>
              <h2>Thông tin cá nhân</h2>
              <p>Thông tin này chỉ dùng cho tài khoản của bạn.</p>
            </div>
          </div>
          {error && (
            <p className="stylist-error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="customer-success" role="status">
              {notice}
            </p>
          )}
          <form className="customer-profile-form" onSubmit={saveProfile}>
            <label>
              Họ và tên
              <input
                value={profile.name}
                onChange={(event) => updateField("name", event.target.value)}
                maxLength={150}
                required
              />
            </label>
            <label>
              Email
              <input value={profile.email} readOnly aria-readonly="true" />
              <small>Email đăng nhập không thể thay đổi tại đây.</small>
            </label>
            <label>
              Số điện thoại
              <input
                type="tel"
                autoComplete="tel"
                value={profile.phone}
                onChange={(event) => updateField("phone", event.target.value)}
                maxLength={30}
              />
            </label>
            <div className="customer-measurement-note">
              Số đo là tùy chọn. Chỉ lưu nếu bạn muốn MÂY dùng để cá nhân hóa
              gợi ý.
            </div>
            <div className="customer-measurement-grid">
              <label>
                Chiều cao (cm)
                <input
                  type="number"
                  min="80"
                  max="250"
                  step="0.5"
                  value={profile.height_cm}
                  onChange={(event) =>
                    updateField("height_cm", event.target.value)
                  }
                  placeholder="Ví dụ: 165"
                />
              </label>
              <label>
                Cân nặng (kg)
                <input
                  type="number"
                  min="20"
                  max="300"
                  step="0.5"
                  value={profile.weight_kg}
                  onChange={(event) =>
                    updateField("weight_kg", event.target.value)
                  }
                  placeholder="Ví dụ: 55"
                />
              </label>
            </div>
            <button
              className="button button-dark"
              type="submit"
              disabled={saving}
            >
              {saving ? "Đang lưu..." : "Lưu thông tin"}
            </button>
          </form>
        </section>

        <section className="customer-account-card customer-order-card">
          <div className="customer-card-heading">
            <span className="customer-card-icon">
              <Icon name="bag" />
            </span>
            <div>
              <h2>Đơn hàng của bạn</h2>
              <p>
                {orders.length
                  ? `${orders.length} đơn gần đây`
                  : "Đơn hàng gắn với tài khoản này."}
              </p>
            </div>
          </div>
          {orders.length ? (
            <div className="customer-order-list">
              {orders.map((order) => (
                <article className="customer-order-row" key={order.id}>
                  <div>
                    <strong>
                      {order.order_code || `Đơn hàng #${order.id}`}
                    </strong>
                    <span>{displayDate(order.created_at)}</span>
                  </div>
                  <div>
                    <strong>{formatPrice(Number(order.total_amount))}</strong>
                    <span
                      className={`customer-order-status status-${order.order_status}`}
                    >
                      {statusNames[order.order_status] || order.order_status}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="customer-empty-copy">
              Chưa có đơn hàng nào được ghi nhận cho tài khoản này.
            </p>
          )}
        </section>

        <section className="customer-account-card customer-history-card">
          <div className="customer-card-heading">
            <span className="customer-card-icon">
              <Icon name="sparkle" />
            </span>
            <div>
              <h2>Lịch sử MÂY Stylist</h2>
              <p>Các tư vấn được lưu riêng theo tài khoản.</p>
            </div>
          </div>
          {conversations.length ? (
            <div className="customer-history-list">
              {conversations.map((conversation) => (
                <Link
                  to={`/stylist?conversation=${conversation.id}`}
                  className="customer-history-row"
                  key={conversation.id}
                >
                  <span>
                    <strong>
                      {conversation.preview || "Cuộc trò chuyện với MÂY"}
                    </strong>
                    <small>{displayDate(conversation.updated_at)}</small>
                  </span>
                  <Icon name="arrow" size={17} />
                </Link>
              ))}
            </div>
          ) : (
            <div className="customer-empty-copy">
              <p>Bạn chưa có cuộc trò chuyện nào.</p>
              <Link to="/stylist">
                Bắt đầu trò chuyện <Icon name="arrow" size={15} />
              </Link>
            </div>
          )}
          {conversations.length > 0 && (
            <Link className="customer-card-link" to="/stylist">
              Mở MÂY Stylist <Icon name="arrow" size={15} />
            </Link>
          )}
        </section>
      </div>
    </main>
  );
}
