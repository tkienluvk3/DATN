import { useEffect, useState } from "react";
import Icon from "../../components/Icon.jsx";
import { adminRequest } from "../../utils/adminApi.js";

const numberFormat = new Intl.NumberFormat("vi-VN");

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(value) {
  const [, month, day] = String(value).slice(0, 10).split("-");
  return month && day ? `${day}/${month}` : "";
}

function formatMetric(value) {
  return value == null ? "—" : numberFormat.format(Number(value));
}

function makeActivityDays(activity) {
  const activityByDay = new Map(
    activity.map((item) => [String(item.day).slice(0, 10), item]),
  );
  const today = new Date();

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - 6 + index,
    );
    const day = dateKey(date);
    const stats = activityByDay.get(day);

    return {
      day,
      recommendations: Number(stats?.recommendations || 0),
      affiliate_clicks: Number(stats?.affiliate_clicks || 0),
    };
  });
}

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    adminRequest("/api/admin/dashboard")
      .then((result) => {
        if (active) setData(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const commerce = data?.commerce;
  const activityDays = makeActivityDays(data?.activity || []);
  const maxActivity = Math.max(
    1,
    ...activityDays.flatMap((item) => [
      item.recommendations,
      item.affiliate_clicks,
    ]),
  );
  const activeProducts = Number(commerce?.active_products || 0);
  const missingAffiliateLinks = Number(
    commerce?.products_missing_affiliate || 0,
  );
  const linkedProducts = Math.max(activeProducts - missingAffiliateLinks, 0);
  const affiliateCoverage = activeProducts
    ? Math.round((linkedProducts / activeProducts) * 100)
    : 0;
  const aiEnabled = commerce ? Number(commerce.ai_enabled) === 1 : null;
  const aiProvider =
    commerce?.ai_provider === "gemini"
      ? "Gemini"
      : commerce?.ai_provider === "openai"
        ? "OpenAI"
        : commerce
          ? "Chưa cấu hình"
          : "—";

  function refreshDashboard() {
    setError("");
    setLoading(true);
    setReloadKey((key) => key + 1);
  }

  return (
    <main className="admin-products-page admin-dashboard-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">
            TỔNG QUAN <span>/</span> VẬN HÀNH
          </p>
          <h1>Dashboard</h1>
          <p className="admin-page-subtitle">
            Theo dõi tư vấn AI, danh mục và lượt chuyển đến đối tác Affiliate.
          </p>
        </div>
        <button
          type="button"
          className="admin-button admin-button-quiet"
          onClick={refreshDashboard}
          disabled={loading}
        >
          {loading ? "Đang cập nhật…" : "Làm mới dữ liệu"}
        </button>
      </div>

      {error && (
        <div className="admin-alert is-error" role="alert">
          {error}
        </div>
      )}

      <section
        className="admin-stats admin-dashboard-stats"
        aria-label="Chỉ số vận hành"
      >
        <article className="admin-stat admin-stat-total">
          <span className="admin-stat-icon">
            <Icon name="package" size={19} />
          </span>
          <div>
            <strong>{formatMetric(commerce?.active_products)}</strong>
            <span>
              Sản phẩm đang bán · {formatMetric(commerce?.products)}{" "}
              sản phẩm toàn hệ thống
            </span>
          </div>
        </article>
        <article className="admin-stat admin-stat-ai">
          <span className="admin-stat-icon">
            <Icon name="sparkle" size={19} />
          </span>
          <div>
            <strong>{formatMetric(commerce?.recommendations_30d)}</strong>
            <span>Lượt tư vấn AI trong 30 ngày</span>
          </div>
        </article>
        <article className="admin-stat admin-stat-affiliate">
          <span className="admin-stat-icon">
            <Icon name="arrow" size={19} />
          </span>
          <div>
            <strong>{formatMetric(commerce?.affiliate_clicks_30d)}</strong>
            <span>Lượt chuyển qua link mua trong 30 ngày</span>
          </div>
        </article>
        <article className="admin-stat admin-stat-customers">
          <span className="admin-stat-icon">
            <Icon name="user" size={19} />
          </span>
          <div>
            <strong>{formatMetric(commerce?.customers)}</strong>
            <span>Tài khoản khách hàng</span>
          </div>
        </article>
      </section>

      <div className="admin-dashboard-grid">
        <section className="admin-product-panel admin-activity-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Hoạt động 7 ngày gần nhất</h2>
              <span>Lượt tư vấn AI và lượt chuyển đến trang đối tác</span>
            </div>
            <div className="admin-activity-legend" aria-hidden="true">
              <span>
                <i className="is-recommendation" /> Tư vấn AI
              </span>
              <span>
                <i className="is-affiliate" /> Click Affiliate
              </span>
            </div>
          </div>
          <div
            className="admin-activity-chart"
            role="img"
            aria-label="Biểu đồ lượt tư vấn AI và click Affiliate trong 7 ngày"
          >
            {activityDays.map((item) => {
              const recommendationHeight = item.recommendations
                ? Math.max((item.recommendations / maxActivity) * 100, 5)
                : 2;
              const affiliateHeight = item.affiliate_clicks
                ? Math.max((item.affiliate_clicks / maxActivity) * 100, 5)
                : 2;

              return (
                <div
                  className="admin-activity-day"
                  key={item.day}
                  title={`${formatDate(item.day)} · ${numberFormat.format(item.recommendations)} lượt tư vấn · ${numberFormat.format(item.affiliate_clicks)} lượt click`}
                >
                  <div className="admin-activity-bars">
                    <i
                      className="is-recommendation"
                      style={{ height: `${recommendationHeight}%` }}
                    />
                    <i
                      className="is-affiliate"
                      style={{ height: `${affiliateHeight}%` }}
                    />
                  </div>
                  <small>{formatDate(item.day)}</small>
                </div>
              );
            })}
          </div>
        </section>

        <section className="admin-product-panel admin-ai-summary">
          <div className="admin-panel-heading">
            <div>
              <h2>Trợ lý Stylist</h2>
              <span>Tình trạng cấu hình AI</span>
            </div>
            <Icon name="sparkle" size={19} />
          </div>
          <div className="admin-ai-summary-body">
            <span
              className={`admin-ai-state ${aiEnabled ? "is-enabled" : "is-disabled"}`}
            >
              <i />
              {aiEnabled === null
                ? "Chưa tải trạng thái"
                : aiEnabled
                  ? "Đang bật"
                  : "Đang tắt"}
            </span>
            <strong>{aiProvider}</strong>
            <span className="admin-ai-model">
              {commerce?.ai_model || "Chưa chọn model"}
            </span>
            <div className="admin-ai-today">
              <b>{formatMetric(commerce?.recommendations_today)}</b>
              <span>lượt tư vấn thành công hôm nay</span>
            </div>
            <a href="/admin/ai">
              Cấu hình hệ thống AI <Icon name="arrow" size={14} />
            </a>
          </div>
        </section>

        <section className="admin-product-panel admin-top-affiliate-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Sản phẩm được quan tâm</h2>
              <span>Lượt nhấp link mua trong 30 ngày · tối đa 5 sản phẩm</span>
            </div>
            <a href="/admin/affiliates" className="admin-inline-link">
              Xem Affiliate <Icon name="arrow" size={13} />
            </a>
          </div>
          <div className="admin-top-product-list">
            {data?.topAffiliateProducts?.length ? (
              data.topAffiliateProducts.map((product) => (
                <div className="admin-top-product-row" key={product.id}>
                  <span>{product.name}</span>
                  <strong>
                    {numberFormat.format(Number(product.click_count || 0))}
                    <small> lượt</small>
                  </strong>
                </div>
              ))
            ) : data ? (
              <p className="admin-empty-note">
                Chưa có lượt chuyển hướng Affiliate trong 30 ngày gần nhất.
              </p>
            ) : (
              <p className="admin-empty-note">Đang tải dữ liệu Affiliate…</p>
            )}
          </div>
        </section>

        <section className="admin-product-panel admin-affiliate-coverage">
          <div className="admin-panel-heading">
            <div>
              <h2>Độ sẵn sàng liên kết mua</h2>
              <span>Sản phẩm đang bán có đường dẫn Affiliate</span>
            </div>
          </div>
          <div className="admin-coverage-body">
            <div className="admin-coverage-summary">
              <strong>{data ? `${affiliateCoverage}%` : "—"}</strong>
              <span>
                {formatMetric(data ? linkedProducts : null)} /{" "}
                {formatMetric(commerce?.active_products)} sản phẩm có link
              </span>
            </div>
            <div
              className="admin-coverage-track"
              role="progressbar"
              aria-label="Tỷ lệ sản phẩm đang bán có liên kết Affiliate"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow={data ? affiliateCoverage : 0}
            >
              <i style={{ width: `${affiliateCoverage}%` }} />
            </div>
            <p>
              Còn <strong>{formatMetric(commerce?.products_missing_affiliate)}</strong>{" "}
              sản phẩm đang bán chưa có link mua.
            </p>
            <a href="/admin/products">
              Quản lý sản phẩm <Icon name="arrow" size={14} />
            </a>
          </div>
        </section>
      </div>
      <p className="admin-data-note">
        Lượt click ghi nhận số lần chuyển từ website sang đối tác; chưa phản ánh
        giao dịch hay hoa hồng được đối tác xác nhận.
      </p>
    </main>
  );
}
