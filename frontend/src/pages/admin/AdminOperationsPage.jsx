import { useEffect, useState } from "react";
import Icon from "../../components/Icon.jsx";
import { adminRequest } from "../../utils/adminApi.js";

const currency = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});
const pageInfo = {
  categories: {
    eyebrow: "DANH MỤC",
    title: "Danh mục sản phẩm",
    subtitle: "Sắp xếp các nhóm hàng và trạng thái hiển thị.",
  },
  styles: {
    eyebrow: "STYLIST",
    title: "Phong cách",
    subtitle: "Quản lý các phong cách dùng trong tư vấn và gợi ý trang phục.",
  },
  users: {
    eyebrow: "KHÁCH HÀNG",
    title: "Quản lý người dùng",
    subtitle: "Theo dõi tài khoản khách hàng và hoạt động mua sắm.",
  },
  ai: {
    eyebrow: "STYLIST",
    title: "Hệ thống gợi ý AI",
    subtitle: "Quản lý hướng dẫn, mô hình và hiệu quả tư vấn.",
  },
  affiliates: {
    eyebrow: "ĐỐI TÁC",
    title: "Quản lý affiliate",
    subtitle:
      "Theo dõi đối tác, lượt bấm mua theo sản phẩm và hoa hồng ghi nhận.",
  },
  reports: {
    eyebrow: "PHÂN TÍCH",
    title: "Thống kê và báo cáo",
    subtitle: "Tổng hợp đơn hàng, doanh thu và sản phẩm bán chạy.",
  },
  settings: {
    eyebrow: "HỆ THỐNG",
    title: "Thiết lập cửa hàng",
    subtitle: "Cập nhật thông tin liên hệ và cấu hình vận hành cơ bản.",
  },
};

function localDate(daysAgo = 0) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function statusLabel(status) {
  return (
    {
      active: "Đang hoạt động",
      hidden: "Đang ẩn",
      blocked: "Đã khóa",
      inactive: "Tạm dừng",
    }[status] || status
  );
}

export default function AdminOperationsPage({ section }) {
  const [data, setData] = useState(null);
  const [productAffiliateClicks, setProductAffiliateClicks] = useState(null);
  const [aiSettings, setAiSettings] = useState(null);
  const [siteSettings, setSiteSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [modalRecord, setModalRecord] = useState(null);
  const [reportFrom, setReportFrom] = useState(() => localDate(29));
  const [reportTo, setReportTo] = useState(() => localDate());
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const paths = {
      categories: "/categories",
      styles: "/styles",
      users: `/users?search=${encodeURIComponent(search)}`,
      affiliates: "/affiliates",
      ai: "/ai-settings",
      settings: "/settings",
    };
    const path =
      section === "reports"
        ? `/reports?from=${reportFrom}&to=${reportTo}`
        : paths[section];
    adminRequest(`/api/admin${path}`)
      .then((result) => {
        if (!active) return;
        if (section === "ai") {
          setAiSettings({
            ...result.settings,
            keyConfigured: result.keyConfigured,
            metrics: result.metrics,
          });
          setData(result.settings);
        } else if (section === "settings") {
          setSiteSettings(result);
          setData(result);
        } else setData(result);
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
  }, [section, search, reportFrom, reportTo, reloadKey]);

  useEffect(() => {
    if (section !== "affiliates") return undefined;
    let active = true;
    adminRequest("/api/admin/affiliate-product-clicks")
      .then((result) => {
        if (active) setProductAffiliateClicks(result);
      })
      .catch((requestError) => {
        if (active) {
          setProductAffiliateClicks([]);
          setError(requestError.message);
        }
      });
    return () => {
      active = false;
    };
  }, [section, reloadKey]);

  function reload(message) {
    setNotice(message);
    setError("");
    setReloadKey((current) => current + 1);
  }

  async function saveRecord(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const editing = Boolean(modalRecord.id);
    const endpoint = section === "affiliates" ? "/affiliates" : `/${section}`;
    const method = editing ? "PUT" : "POST";
    const payload =
      section === "affiliates"
        ? {
            name: modalRecord.name,
            website_url: modalRecord.website_url,
            tracking_template: modalRecord.tracking_template,
          }
        : {
            name: modalRecord.name,
            description: modalRecord.description || "",
            ...(editing ? { status: modalRecord.status } : {}),
          };
    try {
      await adminRequest(
        `/api/admin${endpoint}${editing ? `/${modalRecord.id}` : ""}`,
        { method, body: JSON.stringify(payload) },
      );
      setModalRecord(null);
      reload(editing ? "Đã cập nhật thông tin." : "Đã tạo mới thành công.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(record, type) {
    const nextStatus =
      type === "users"
        ? record.status === "active"
          ? "blocked"
          : "active"
        : record.status === "active"
          ? type === "affiliates"
            ? "inactive"
            : "hidden"
          : "active";
    try {
      const endpoint =
        type === "users"
          ? `/users/${record.id}/status`
          : `/${type}/${record.id}${type === "affiliates" ? "/status" : ""}`;
      const method =
        type === "users" || type === "affiliates" ? "PATCH" : "PUT";
      const body =
        type === "categories"
          ? { name: record.name, status: nextStatus }
          : type === "styles"
            ? {
                name: record.name,
                description: record.description || "",
                status: nextStatus,
              }
            : { status: nextStatus };
      await adminRequest(`/api/admin${endpoint}`, {
        method,
        body: JSON.stringify(body),
      });
      reload(
        nextStatus === "blocked" ||
          nextStatus === "hidden" ||
          nextStatus === "inactive"
          ? "Đã cập nhật trạng thái."
          : "Đã kích hoạt lại.",
      );
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function deleteRecord(record) {
    if (!window.confirm(`Xóa “${record.name}”?`)) return;
    try {
      await adminRequest(`/api/admin/${section}/${record.id}`, {
        method: "DELETE",
      });
      reload("Đã xóa mục đã chọn.");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function saveAiSettings(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await adminRequest("/api/admin/ai-settings", {
        method: "PUT",
        body: JSON.stringify(aiSettings),
      });
      reload("Đã lưu cấu hình hệ thống gợi ý.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveSiteSettings(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await adminRequest("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify(siteSettings),
      });
      reload("Đã lưu thiết lập cửa hàng.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  function exportReport() {
    const rows = [
      ["Ngày", "Số đơn", "Doanh thu"],
      ...(data?.daily || []).map((row) => [
        row.day,
        row.orders_count,
        row.revenue,
      ]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`).join(",")).join("\r\n")}`;
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `may-bao-cao-${reportFrom}-${reportTo}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const page = pageInfo[section] || pageInfo.categories;
  const affiliateClickRows = productAffiliateClicks || [];
  const affiliateClicksLoading = productAffiliateClicks === null;
  const records = Array.isArray(data) ? data : [];
  const chartMax = Math.max(
    ...(data?.daily || []).map((row) => Number(row.revenue)),
    1,
  );

  return (
    <main className="admin-products-page admin-operations-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">
            {page.eyebrow} <span>/</span> QUẢN TRỊ
          </p>
          <h1>{page.title}</h1>
          <p className="admin-page-subtitle">{page.subtitle}</p>
        </div>
        {["categories", "styles", "affiliates"].includes(section) && (
          <button
            className="admin-button admin-button-primary"
            type="button"
            onClick={() =>
              setModalRecord({
                name: "",
                description: "",
                website_url: "",
                tracking_template: "",
                status: "active",
              })
            }
          >
            <Icon name="plus" size={16} /> Thêm mới
          </button>
        )}
        {section === "reports" && (
          <button
            className="admin-button admin-button-quiet"
            type="button"
            onClick={exportReport}
          >
            <Icon name="arrow" size={15} /> Tải CSV
          </button>
        )}
      </div>

      {(error || notice) && (
        <div
          className={error ? "admin-alert is-error" : "admin-alert is-success"}
          role="status"
        >
          {error || notice}
        </div>
      )}

      {["categories", "styles", "users", "affiliates"].includes(section) && (
        <section className="admin-product-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>{page.title}</h2>
              <span>
                {loading ? "Đang tải dữ liệu..." : `${records.length} mục`}
              </span>
            </div>
            <label className="admin-search">
              <Icon name="search" size={16} />
              <input
                aria-label="Tìm kiếm"
                placeholder="Tìm theo tên hoặc thông tin"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
          </div>
          <div className="admin-table-scroll">
            <table className="admin-product-table admin-operations-table">
              <thead>
                <tr>
                  {section === "categories" && (
                    <>
                      <th>Tên danh mục</th>
                      <th>Sản phẩm</th>
                      <th>Đường dẫn</th>
                      <th>Trạng thái</th>
                      <th></th>
                    </>
                  )}
                  {section === "styles" && (
                    <>
                      <th>Phong cách</th>
                      <th>Mô tả</th>
                      <th>Đường dẫn</th>
                      <th>Trạng thái</th>
                      <th></th>
                    </>
                  )}
                  {section === "users" && (
                    <>
                      <th>Khách hàng</th>
                      <th>Liên hệ</th>
                      <th>Đơn hoàn tất</th>
                      <th>Giá trị mua</th>
                      <th>Trạng thái</th>
                      <th></th>
                    </>
                  )}
                  {section === "affiliates" && (
                    <>
                      <th>Đối tác</th>
                      <th>Liên kết</th>
                      <th>Lượt truy cập</th>
                      <th>Chuyển đổi</th>
                      <th>Hoa hồng</th>
                      <th>Trạng thái</th>
                      <th></th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td className="admin-table-message" colSpan="7">
                      Đang tải dữ liệu...
                    </td>
                  </tr>
                )}
                {!loading && !records.length && (
                  <tr>
                    <td className="admin-table-message" colSpan="7">
                      Chưa có dữ liệu trong mục này.
                    </td>
                  </tr>
                )}
                {!loading &&
                  section === "categories" &&
                  records.map((record) => (
                    <tr key={record.id}>
                      <td>
                        <strong>{record.name}</strong>
                      </td>
                      <td>{record.product_count}</td>
                      <td>{record.slug}</td>
                      <td>
                        <span
                          className={`admin-status status-${record.status}`}
                        >
                          {statusLabel(record.status)}
                        </span>
                      </td>
                      <td>
                        <div className="admin-row-actions">
                          <button
                            className="admin-icon-button"
                            title="Sửa"
                            aria-label={`Sửa ${record.name}`}
                            onClick={() => setModalRecord(record)}
                          >
                            <Icon name="edit" size={16} />
                          </button>
                          <button
                            className="admin-icon-button"
                            title="Ẩn hoặc hiện"
                            aria-label={`Đổi trạng thái ${record.name}`}
                            onClick={() => toggleStatus(record, section)}
                          >
                            <Icon name="filter" size={16} />
                          </button>
                          <button
                            className="admin-icon-button is-danger"
                            title="Xóa"
                            aria-label={`Xóa ${record.name}`}
                            onClick={() => deleteRecord(record)}
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                {!loading &&
                  section === "styles" &&
                  records.map((record) => (
                    <tr key={record.id}>
                      <td>
                        <strong>{record.name}</strong>
                      </td>
                      <td>{record.description || "—"}</td>
                      <td>{record.slug}</td>
                      <td>
                        <span
                          className={`admin-status status-${record.status}`}
                        >
                          {statusLabel(record.status)}
                        </span>
                      </td>
                      <td>
                        <div className="admin-row-actions">
                          <button
                            className="admin-icon-button"
                            title="Sửa"
                            aria-label={`Sửa ${record.name}`}
                            onClick={() => setModalRecord(record)}
                          >
                            <Icon name="edit" size={16} />
                          </button>
                          <button
                            className="admin-icon-button"
                            title="Ẩn hoặc hiện"
                            aria-label={`Đổi trạng thái ${record.name}`}
                            onClick={() => toggleStatus(record, section)}
                          >
                            <Icon name="filter" size={16} />
                          </button>
                          <button
                            className="admin-icon-button is-danger"
                            title="Xóa"
                            aria-label={`Xóa ${record.name}`}
                            onClick={() => deleteRecord(record)}
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                {!loading &&
                  section === "users" &&
                  records.map((record) => (
                    <tr key={record.id}>
                      <td>
                        <strong>{record.full_name}</strong>
                        <small className="admin-cell-subtitle">
                          Khách hàng #{record.id}
                        </small>
                      </td>
                      <td>
                        {record.email}
                        <small className="admin-cell-subtitle">
                          {record.phone || "Chưa có số điện thoại"}
                        </small>
                      </td>
                      <td>{record.order_count}</td>
                      <td>{currency.format(Number(record.lifetime_value))}</td>
                      <td>
                        <span
                          className={`admin-status status-${record.status === "blocked" ? "hidden" : "active"}`}
                        >
                          {statusLabel(record.status)}
                        </span>
                      </td>
                      <td>
                        <button
                          className="admin-button admin-button-quiet admin-row-button"
                          type="button"
                          onClick={() => toggleStatus(record, section)}
                        >
                          {record.status === "active" ? "Khóa" : "Mở khóa"}
                        </button>
                      </td>
                    </tr>
                  ))}
                {!loading &&
                  section === "affiliates" &&
                  records.map((record) => (
                    <tr key={record.id}>
                      <td>
                        <strong>{record.name}</strong>
                        <small className="admin-cell-subtitle">
                          {record.website_url || "Chưa nhập website"}
                        </small>
                      </td>
                      <td>{record.link_count}</td>
                      <td>{record.click_count}</td>
                      <td>{record.conversion_count}</td>
                      <td>
                        {currency.format(Number(record.commission_total))}
                      </td>
                      <td>
                        <span
                          className={`admin-status status-${record.status === "active" ? "active" : "hidden"}`}
                        >
                          {statusLabel(record.status)}
                        </span>
                      </td>
                      <td>
                        <button
                          className="admin-button admin-button-quiet admin-row-button"
                          type="button"
                          onClick={() => toggleStatus(record, section)}
                        >
                          {record.status === "active"
                            ? "Tạm dừng"
                            : "Kích hoạt"}
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {section === "affiliates" && (
        <section className="admin-product-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Lượt bấm mua theo sản phẩm</h2>
              <span>
                {affiliateClicksLoading
                  ? "Đang tải..."
                  : `${affiliateClickRows.length} sản phẩm có link · ${affiliateClickRows.reduce((sum, item) => sum + Number(item.click_count), 0)} lượt bấm`}
              </span>
            </div>
          </div>
          <div className="admin-table-scroll">
            <table className="admin-product-table admin-operations-table">
              <thead>
                <tr>
                  <th>Sản phẩm</th>
                  <th>Lượt bấm</th>
                  <th>Click gần nhất</th>
                  <th>Link affiliate</th>
                </tr>
              </thead>
              <tbody>
                {affiliateClicksLoading && (
                  <tr>
                    <td className="admin-table-message" colSpan="4">
                      Đang tải lượt bấm sản phẩm...
                    </td>
                  </tr>
                )}
                {!affiliateClicksLoading && !affiliateClickRows.length && (
                  <tr>
                    <td className="admin-table-message" colSpan="4">
                      Chưa có sản phẩm nào được gắn link mua hàng.
                    </td>
                  </tr>
                )}
                {!affiliateClicksLoading &&
                  affiliateClickRows.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.name}</strong>
                        <small className="admin-cell-subtitle">
                          {item.slug}
                        </small>
                      </td>
                      <td>{Number(item.click_count)}</td>
                      <td>
                        {item.last_clicked_at
                          ? new Date(item.last_clicked_at).toLocaleString(
                              "vi-VN",
                            )
                          : "Chưa có"}
                      </td>
                      <td>
                        <a
                          href={item.affiliate_url}
                          target="_blank"
                          rel="noreferrer sponsored"
                        >
                          Mở link
                        </a>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <p className="admin-data-note">
            Đây là số lần chuyển hướng từ MÂY tới link affiliate, không phải số
            đơn mua hoặc lượt khách duy nhất. Đơn hàng/hoa hồng cần dữ liệu xác
            nhận từ mạng affiliate.
          </p>
        </section>
      )}

      {section === "ai" && aiSettings && (
        <>
          <section className="admin-stats admin-ai-stats">
            <article className="admin-stat admin-stat-total">
              <span className="admin-stat-icon">
                <Icon name="sparkle" size={18} />
              </span>
              <div>
                <strong>{aiSettings.metrics?.total_requests ?? 0}</strong>
                <span>Tổng lượt tư vấn ghi nhận</span>
              </div>
            </article>
            <article className="admin-stat admin-stat-active">
              <span className="admin-stat-icon">
                <Icon name="check" size={18} />
              </span>
              <div>
                <strong>{aiSettings.metrics?.requests_30d ?? 0}</strong>
                <span>Lượt tư vấn 30 ngày</span>
              </div>
            </article>
            <article className="admin-stat admin-stat-draft">
              <span className="admin-stat-icon">
                <Icon name="heart" size={18} />
              </span>
              <div>
                <strong>{aiSettings.metrics?.helpful ?? 0}</strong>
                <span>Đánh giá hữu ích</span>
              </div>
            </article>
            <article className="admin-stat admin-stat-stock">
              <span className="admin-stat-icon">
                <Icon name="filter" size={18} />
              </span>
              <div>
                <strong>{aiSettings.metrics?.not_helpful ?? 0}</strong>
                <span>Đánh giá chưa hữu ích</span>
              </div>
            </article>
          </section>
          <form
            className="admin-product-panel admin-settings-form"
            onSubmit={saveAiSettings}
          >
            <div className="admin-panel-heading">
              <div>
                <h2>Cấu hình mô hình tư vấn</h2>
                <span>
                  Khóa API được giữ trong biến môi trường backend và không hiển
                  thị tại đây.
                </span>
              </div>
              <span
                className={`admin-status ${aiSettings.enabled ? "status-active" : "status-hidden"}`}
              >
                {aiSettings.enabled ? "Đã bật" : "Đang tắt"}
              </span>
            </div>
            <div className="admin-form-grid">
              <label className="admin-form-field">
                <span>Nhà cung cấp</span>
                <select
                  value={aiSettings.provider}
                  onChange={(event) =>
                    setAiSettings((current) => ({
                      ...current,
                      provider: event.target.value,
                      model:
                        event.target.value === "gemini"
                          ? "gemini-3.5-flash-lite"
                          : "gpt-4o-mini",
                    }))
                  }
                >
                  <option value="gemini">Google Gemini</option>
                  <option value="openai">OpenAI</option>
                </select>
              </label>
              <label className="admin-form-field">
                <span>Tên model</span>
                <input
                  value={aiSettings.model || ""}
                  onChange={(event) =>
                    setAiSettings((current) => ({
                      ...current,
                      model: event.target.value,
                    }))
                  }
                  maxLength="120"
                  required
                />
              </label>
              <label className="admin-form-field admin-form-check">
                <input
                  type="checkbox"
                  checked={Boolean(aiSettings.enabled)}
                  onChange={(event) =>
                    setAiSettings((current) => ({
                      ...current,
                      enabled: event.target.checked ? 1 : 0,
                    }))
                  }
                />
                <span>Bật tư vấn bằng AI</span>
              </label>
              <span
                className={`admin-key-state ${aiSettings.keyConfigured ? "is-ready" : "is-missing"}`}
              >
                {aiSettings.keyConfigured
                  ? "Đã tìm thấy API key trong backend environment."
                  : `Chưa tìm thấy ${aiSettings.provider === "gemini" ? "GEMINI_API_KEY" : "OPENAI_API_KEY"} trong backend environment.`}
              </span>
              <label className="admin-form-field admin-form-wide">
                <span>Hướng dẫn hệ thống</span>
                <textarea
                  rows="7"
                  maxLength="12000"
                  value={aiSettings.system_prompt || ""}
                  onChange={(event) =>
                    setAiSettings((current) => ({
                      ...current,
                      system_prompt: event.target.value,
                    }))
                  }
                  required
                />
              </label>
              <p className="admin-data-note admin-form-wide">
                Cấu hình này lưu model và hướng dẫn; API key không được lưu
                trong cơ sở dữ liệu. Lượt tư vấn chỉ xuất hiện tại thống kê khi
                backend ghi log.
              </p>
            </div>
            <div className="admin-form-actions">
              <button
                className="admin-button admin-button-primary"
                type="submit"
                disabled={saving}
              >
                {saving ? "Đang lưu..." : "Lưu cấu hình AI"}
              </button>
            </div>
          </form>
        </>
      )}

      {section === "reports" && (
        <>
          <section className="admin-product-panel admin-report-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>Khoảng thời gian báo cáo</h2>
                <span>Doanh thu loại trừ đơn đã hủy và trả hàng.</span>
              </div>
              <div className="admin-date-controls">
                <label>
                  Từ
                  <input
                    type="date"
                    value={reportFrom}
                    max={reportTo}
                    onChange={(event) => setReportFrom(event.target.value)}
                  />
                </label>
                <label>
                  Đến
                  <input
                    type="date"
                    value={reportTo}
                    min={reportFrom}
                    onChange={(event) => setReportTo(event.target.value)}
                  />
                </label>
              </div>
            </div>
            <div className="admin-report-summary">
              <article>
                <span>Doanh thu</span>
                <strong>
                  {currency.format(
                    (data?.daily || []).reduce(
                      (sum, row) => sum + Number(row.revenue),
                      0,
                    ),
                  )}
                </strong>
              </article>
              <article>
                <span>Đơn hàng</span>
                <strong>
                  {(data?.daily || []).reduce(
                    (sum, row) => sum + Number(row.orders_count),
                    0,
                  )}
                </strong>
              </article>
            </div>
            <div className="admin-report-chart">
              {loading ? (
                <p className="admin-empty-note">Đang tải báo cáo...</p>
              ) : (data?.daily || []).length ? (
                data.daily.map((row) => (
                  <div className="admin-report-bar-row" key={row.day}>
                    <span>{row.day}</span>
                    <div>
                      <i
                        style={{
                          width: `${Math.max((Number(row.revenue) / chartMax) * 100, Number(row.revenue) ? 2 : 0)}%`,
                        }}
                      />
                    </div>
                    <strong>{currency.format(Number(row.revenue))}</strong>
                  </div>
                ))
              ) : (
                <p className="admin-empty-note">
                  Không có đơn hàng trong khoảng ngày này.
                </p>
              )}
            </div>
          </section>
          <div className="admin-dashboard-grid admin-report-lists">
            <section className="admin-product-panel">
              <div className="admin-panel-heading">
                <div>
                  <h2>Trạng thái đơn</h2>
                  <span>Phân bổ trong khoảng đã chọn</span>
                </div>
              </div>
              <div className="admin-low-stock-list">
                {(data?.statuses || []).map((item) => (
                  <div key={item.order_status}>
                    <span>{item.order_status}</span>
                    <strong>{item.orders_count}</strong>
                  </div>
                ))}
              </div>
            </section>
            <section className="admin-product-panel">
              <div className="admin-panel-heading">
                <div>
                  <h2>Sản phẩm bán chạy</h2>
                  <span>Tối đa 10 sản phẩm</span>
                </div>
              </div>
              <div className="admin-low-stock-list">
                {(data?.topProducts || []).map((item) => (
                  <div key={item.product_name}>
                    <span>
                      {item.product_name}
                      <small className="admin-cell-subtitle">
                        {currency.format(Number(item.revenue))}
                      </small>
                    </span>
                    <strong>{item.quantity}</strong>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}

      {section === "settings" && siteSettings && (
        <form
          className="admin-product-panel admin-settings-form"
          onSubmit={saveSiteSettings}
        >
          <div className="admin-panel-heading">
            <div>
              <h2>Thông tin cửa hàng</h2>
              <span>
                Các giá trị được lưu trong cơ sở dữ liệu của cửa hàng.
              </span>
            </div>
          </div>
          <div className="admin-form-grid">
            <label className="admin-form-field">
              <span>Tên cửa hàng</span>
              <input
                value={siteSettings.store_name || ""}
                onChange={(event) =>
                  setSiteSettings((current) => ({
                    ...current,
                    store_name: event.target.value,
                  }))
                }
                required
              />
            </label>
            <label className="admin-form-field">
              <span>Email liên hệ</span>
              <input
                type="email"
                value={siteSettings.contact_email || ""}
                onChange={(event) =>
                  setSiteSettings((current) => ({
                    ...current,
                    contact_email: event.target.value,
                  }))
                }
                required
              />
            </label>
            <label className="admin-form-field">
              <span>Hotline</span>
              <input
                value={siteSettings.hotline || ""}
                onChange={(event) =>
                  setSiteSettings((current) => ({
                    ...current,
                    hotline: event.target.value,
                  }))
                }
                required
              />
            </label>
            <label className="admin-form-field">
              <span>Tiền tệ</span>
              <select
                value={siteSettings.currency || "VND"}
                onChange={(event) =>
                  setSiteSettings((current) => ({
                    ...current,
                    currency: event.target.value,
                  }))
                }
              >
                <option value="VND">VND · Việt Nam đồng</option>
              </select>
            </label>
            <label className="admin-form-field admin-form-wide">
              <span>Địa chỉ</span>
              <textarea
                rows="3"
                value={siteSettings.address || ""}
                onChange={(event) =>
                  setSiteSettings((current) => ({
                    ...current,
                    address: event.target.value,
                  }))
                }
                required
              />
            </label>
          </div>
          <div className="admin-form-actions">
            <button
              className="admin-button admin-button-primary"
              type="submit"
              disabled={saving}
            >
              {saving ? "Đang lưu..." : "Lưu thiết lập"}
            </button>
          </div>
        </form>
      )}

      {modalRecord && (
        <div
          className="admin-modal-backdrop"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setModalRecord(null)
          }
        >
          <section
            className="admin-product-modal admin-small-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-record-title"
          >
            <div className="admin-modal-heading">
              <div>
                <p className="admin-eyebrow">{page.eyebrow}</p>
                <h2 id="admin-record-title">
                  {modalRecord.id ? "Chỉnh sửa" : "Thêm mới"}
                </h2>
              </div>
              <button
                className="admin-icon-button"
                type="button"
                onClick={() => setModalRecord(null)}
                aria-label="Đóng"
              >
                <Icon name="close" size={18} />
              </button>
            </div>
            <form className="admin-product-form" onSubmit={saveRecord}>
              <label className="admin-form-field admin-form-wide">
                <span>
                  {section === "affiliates"
                    ? "Tên đối tác"
                    : section === "styles"
                      ? "Tên phong cách"
                      : "Tên danh mục"}
                </span>
                <input
                  autoFocus
                  value={modalRecord.name || ""}
                  onChange={(event) =>
                    setModalRecord((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  maxLength="180"
                  required
                />
              </label>
              {section === "styles" && (
                <label className="admin-form-field admin-form-wide">
                  <span>Mô tả</span>
                  <textarea
                    rows="3"
                    value={modalRecord.description || ""}
                    onChange={(event) =>
                      setModalRecord((current) => ({
                        ...current,
                        description: event.target.value,
                      }))
                    }
                  />
                </label>
              )}
              {section === "affiliates" && (
                <>
                  <label className="admin-form-field admin-form-wide">
                    <span>Website</span>
                    <input
                      type="url"
                      value={modalRecord.website_url || ""}
                      onChange={(event) =>
                        setModalRecord((current) => ({
                          ...current,
                          website_url: event.target.value,
                        }))
                      }
                      placeholder="https://"
                    />
                  </label>
                  <label className="admin-form-field admin-form-wide">
                    <span>Mẫu tracking URL</span>
                    <input
                      value={modalRecord.tracking_template || ""}
                      onChange={(event) =>
                        setModalRecord((current) => ({
                          ...current,
                          tracking_template: event.target.value,
                        }))
                      }
                    />
                  </label>
                </>
              )}
              {modalRecord.id && (
                <label className="admin-form-field">
                  <span>Trạng thái</span>
                  <select
                    value={modalRecord.status}
                    onChange={(event) =>
                      setModalRecord((current) => ({
                        ...current,
                        status: event.target.value,
                      }))
                    }
                  >
                    <option value="active">Đang hoạt động</option>
                    <option value="hidden">Đang ẩn</option>
                  </select>
                </label>
              )}
              <div className="admin-form-actions admin-form-wide">
                <button
                  className="admin-button admin-button-quiet"
                  type="button"
                  onClick={() => setModalRecord(null)}
                >
                  Hủy
                </button>
                <button
                  className="admin-button admin-button-primary"
                  type="submit"
                  disabled={saving}
                >
                  {saving ? "Đang lưu..." : "Lưu"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
