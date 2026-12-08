import { useEffect, useMemo, useState } from "react";
import Icon from "../../components/Icon.jsx";
import { adminRequest } from "../../utils/adminApi.js";

const emptyCreator = {
  display_name: "",
  tiktok_handle: "",
  profile_url: "",
  height_cm: "",
  weight_kg: "",
  clothing_size: "",
  style_tags: "",
  permission_status: "pending",
  permission_reference: "",
  status: "hidden",
};

const emptyLook = {
  creator_id: "",
  title: "",
  video_url: "",
  occasion: "",
  style_tags: "",
  notes: "",
  product_slugs: [],
  status: "active",
};

const permissionLabels = {
  pending: "Chờ xác nhận",
  approved: "Đã xác nhận",
  revoked: "Đã thu hồi",
};

function CreatorForm({ creator, saving, onClose, onSubmit }) {
  const [form, setForm] = useState(creator);
  function update(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  return (
    <div
      className="admin-modal-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section
        className="admin-product-modal creator-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="creator-form-title"
      >
        <div className="admin-modal-heading">
          <div>
            <p className="admin-eyebrow">CREATOR TIKTOK</p>
            <h2 id="creator-form-title">
              {creator.id ? "Cập nhật creator" : "Thêm creator"}
            </h2>
          </div>
          <button
            className="admin-icon-button"
            type="button"
            onClick={onClose}
            aria-label="Đóng"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
        <form
          className="admin-product-form"
          onSubmit={(event) => onSubmit(event, form)}
        >
          <label className="admin-form-field">
            <span>
              Tên hiển thị <b>*</b>
            </span>
            <input
              name="display_name"
              value={form.display_name}
              onChange={update}
              maxLength={120}
              required
              autoFocus
            />
          </label>
          <label className="admin-form-field">
            <span>
              Tên tài khoản TikTok <b>*</b>
            </span>
            <input
              name="tiktok_handle"
              value={form.tiktok_handle}
              onChange={update}
              placeholder="@tenkenh"
              maxLength={100}
              required
            />
          </label>
          <label className="admin-form-field admin-form-wide">
            <span>
              Liên kết hồ sơ TikTok <b>*</b>
            </span>
            <input
              name="profile_url"
              type="url"
              value={form.profile_url}
              onChange={update}
              placeholder="https://www.tiktok.com/@tenkenh"
              maxLength={1000}
              required
            />
          </label>
          <label className="admin-form-field">
            <span>Chiều cao (cm, creator tự khai)</span>
            <input
              name="height_cm"
              type="number"
              min="80"
              max="250"
              step="0.1"
              value={form.height_cm ?? ""}
              onChange={update}
            />
          </label>
          <label className="admin-form-field">
            <span>Cân nặng (kg, creator tự khai)</span>
            <input
              name="weight_kg"
              type="number"
              min="20"
              max="300"
              step="0.1"
              value={form.weight_kg ?? ""}
              onChange={update}
            />
          </label>
          <label className="admin-form-field">
            <span>Size thường mặc</span>
            <input
              name="clothing_size"
              value={form.clothing_size || ""}
              onChange={update}
              maxLength={40}
              placeholder="Ví dụ: M / 28"
            />
          </label>
          <label className="admin-form-field">
            <span>Phong cách (cách nhau bằng dấu phẩy)</span>
            <input
              name="style_tags"
              value={form.style_tags || ""}
              onChange={update}
              maxLength={500}
              placeholder="casual, streetwear, công sở"
            />
          </label>
          <label className="admin-form-field">
            <span>
              Quyền sử dụng dữ liệu <b>*</b>
            </span>
            <select
              name="permission_status"
              value={form.permission_status}
              onChange={update}
            >
              <option value="pending">Chờ xác nhận</option>
              <option value="approved">Đã xác nhận</option>
              <option value="revoked">Đã thu hồi</option>
            </select>
          </label>
          <label className="admin-form-field">
            <span>Trạng thái hiển thị</span>
            <select name="status" value={form.status} onChange={update}>
              <option value="active">Đang hoạt động</option>
              <option value="hidden">Đang ẩn</option>
            </select>
          </label>
          <label className="admin-form-field admin-form-wide">
            <span>
              Ghi chú quyền sử dụng{" "}
              {form.permission_status === "approved" && <b>*</b>}
            </span>
            <textarea
              name="permission_reference"
              rows="2"
              value={form.permission_reference || ""}
              onChange={update}
              maxLength={500}
              placeholder="Ghi nguồn và ngày xác nhận; chỉ dùng dữ liệu được phép đưa vào gợi ý AI."
            />
          </label>
          <p className="admin-data-note admin-form-wide">
            Creator chỉ được đưa vào ngữ cảnh AI khi quyền sử dụng đã xác nhận
            và trạng thái đang hoạt động. Chỉ nhập chiều cao/cân nặng do creator
            tự cung cấp.
          </p>
          <div className="admin-form-actions admin-form-wide">
            <button
              className="admin-button admin-button-quiet"
              type="button"
              onClick={onClose}
            >
              Hủy
            </button>
            <button
              className="admin-button admin-button-primary"
              type="submit"
              disabled={saving}
            >
              {saving ? "Đang lưu..." : "Lưu creator"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function LookForm({ look, creators, products, saving, onClose, onSubmit }) {
  const [form, setForm] = useState(look);
  const [productSearch, setProductSearch] = useState("");
  const visibleProducts = useMemo(() => {
    const query = productSearch.trim().toLocaleLowerCase("vi");
    return products.filter((product) =>
      `${product.name} ${product.category || ""}`
        .toLocaleLowerCase("vi")
        .includes(query),
    );
  }, [products, productSearch]);

  function update(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  function toggleProduct(slug) {
    setForm((current) => ({
      ...current,
      product_slugs: current.product_slugs.includes(slug)
        ? current.product_slugs.filter((item) => item !== slug)
        : [...current.product_slugs, slug],
    }));
  }

  return (
    <div
      className="admin-modal-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section
        className="admin-product-modal creator-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="look-form-title"
      >
        <div className="admin-modal-heading">
          <div>
            <p className="admin-eyebrow">OUTFIT THAM KHẢO</p>
            <h2 id="look-form-title">
              {look.id ? "Cập nhật outfit" : "Thêm outfit"}
            </h2>
          </div>
          <button
            className="admin-icon-button"
            type="button"
            onClick={onClose}
            aria-label="Đóng"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
        <form
          className="admin-product-form"
          onSubmit={(event) => onSubmit(event, form)}
        >
          <label className="admin-form-field admin-form-wide">
            <span>
              Creator <b>*</b>
            </span>
            <select
              name="creator_id"
              value={form.creator_id}
              onChange={update}
              required
            >
              <option value="">Chọn creator</option>
              {creators.map((creator) => (
                <option key={creator.id} value={creator.id}>
                  {creator.display_name} · @{creator.tiktok_handle} (
                  {permissionLabels[creator.permission_status]})
                </option>
              ))}
            </select>
          </label>
          <label className="admin-form-field admin-form-wide">
            <span>
              Tên outfit <b>*</b>
            </span>
            <input
              name="title"
              value={form.title}
              onChange={update}
              maxLength={180}
              required
              autoFocus
            />
          </label>
          <label className="admin-form-field admin-form-wide">
            <span>
              Liên kết video TikTok <b>*</b>
            </span>
            <input
              name="video_url"
              type="url"
              value={form.video_url}
              onChange={update}
              placeholder="https://www.tiktok.com/@.../video/..."
              maxLength={1000}
              required
            />
          </label>
          <label className="admin-form-field">
            <span>Dịp mặc</span>
            <input
              name="occasion"
              value={form.occasion || ""}
              onChange={update}
              maxLength={120}
              placeholder="Đi học, đi làm, dạo phố..."
            />
          </label>
          <label className="admin-form-field">
            <span>Phong cách</span>
            <input
              name="style_tags"
              value={form.style_tags || ""}
              onChange={update}
              maxLength={500}
              placeholder="casual, vintage..."
            />
          </label>
          <div className="admin-form-field admin-form-wide">
            <span>
              Sản phẩm cửa hàng trong outfit <b>*</b> · Đã chọn{" "}
              {form.product_slugs.length}
            </span>
            <label className="admin-search creator-product-search">
              <Icon name="search" size={15} />
              <input
                value={productSearch}
                onChange={(event) => setProductSearch(event.target.value)}
                placeholder="Tìm sản phẩm..."
                aria-label="Tìm sản phẩm trong danh mục"
              />
            </label>
            <div className="creator-product-picker">
              {visibleProducts.map((product) => (
                <label className="creator-product-option" key={product.id}>
                  <input
                    type="checkbox"
                    checked={form.product_slugs.includes(product.id)}
                    onChange={() => toggleProduct(product.id)}
                  />
                  {product.image && (
                    <img src={product.image} alt="" loading="lazy" />
                  )}
                  <span>
                    <strong>{product.name}</strong>
                    <small>{product.category || "Chưa phân loại"}</small>
                  </span>
                </label>
              ))}
              {!visibleProducts.length && (
                <p className="admin-empty-note">
                  Không tìm thấy sản phẩm đang bán.
                </p>
              )}
            </div>
          </div>
          <label className="admin-form-field">
            <span>Trạng thái</span>
            <select name="status" value={form.status} onChange={update}>
              <option value="active">Đang hoạt động</option>
              <option value="hidden">Đang ẩn</option>
            </select>
          </label>
          <label className="admin-form-field">
            <span>Ghi chú (không bắt buộc)</span>
            <input
              name="notes"
              value={form.notes || ""}
              onChange={update}
              maxLength={3000}
            />
          </label>
          <p className="admin-data-note admin-form-wide">
            AI chỉ giới thiệu sản phẩm đã liên kết với outfit này. Hãy lưu liên
            kết video gốc, không tải lại ảnh/video creator khi chưa có quyền.
          </p>
          <div className="admin-form-actions admin-form-wide">
            <button
              className="admin-button admin-button-quiet"
              type="button"
              onClick={onClose}
            >
              Hủy
            </button>
            <button
              className="admin-button admin-button-primary"
              type="submit"
              disabled={saving || !form.product_slugs.length}
            >
              {saving ? "Đang lưu..." : "Lưu outfit"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function StylistCreatorsAdminPage() {
  const [creators, setCreators] = useState([]);
  const [looks, setLooks] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [creatorForm, setCreatorForm] = useState(null);
  const [lookForm, setLookForm] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      adminRequest("/api/admin/stylist-creators"),
      adminRequest("/api/admin/stylist-looks"),
      adminRequest("/api/admin/stylist-products"),
    ])
      .then(([creatorData, lookData, productData]) => {
        if (!active) return;
        setCreators(creatorData);
        setLooks(lookData);
        setProducts(productData);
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

  const normalizedSearch = search.trim().toLocaleLowerCase("vi");
  const visibleCreators = creators.filter((creator) =>
    `${creator.display_name} ${creator.tiktok_handle} ${creator.style_tags || ""}`
      .toLocaleLowerCase("vi")
      .includes(normalizedSearch),
  );
  const visibleLooks = looks.filter((look) =>
    `${look.title} ${look.creator_name} ${look.tiktok_handle} ${look.style_tags || ""}`
      .toLocaleLowerCase("vi")
      .includes(normalizedSearch),
  );
  const approvedCount = creators.filter(
    (creator) =>
      creator.permission_status === "approved" && creator.status === "active",
  ).length;

  function reload(message) {
    setNotice(message);
    setError("");
    setReloadKey((current) => current + 1);
  }

  async function saveCreator(event, form) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const editing = Boolean(form.id);
    try {
      await adminRequest(
        `/api/admin/stylist-creators${editing ? `/${form.id}` : ""}`,
        {
          method: editing ? "PUT" : "POST",
          body: JSON.stringify(form),
        },
      );
      setCreatorForm(null);
      reload(editing ? "Đã cập nhật creator." : "Đã thêm creator.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveLook(event, form) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const editing = Boolean(form.id);
    try {
      await adminRequest(
        `/api/admin/stylist-looks${editing ? `/${form.id}` : ""}`,
        {
          method: editing ? "PUT" : "POST",
          body: JSON.stringify({
            ...form,
            creator_id: Number(form.creator_id),
          }),
        },
      );
      setLookForm(null);
      reload(editing ? "Đã cập nhật outfit." : "Đã thêm outfit.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteCreator(creator) {
    if (
      !window.confirm(
        `Xóa creator “${creator.display_name}” và toàn bộ outfit liên quan?`,
      )
    )
      return;
    setError("");
    try {
      await adminRequest(`/api/admin/stylist-creators/${creator.id}`, {
        method: "DELETE",
      });
      reload("Đã xóa creator và outfit liên quan.");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function deleteLook(look) {
    if (!window.confirm(`Xóa outfit “${look.title}”?`)) return;
    setError("");
    try {
      await adminRequest(`/api/admin/stylist-looks/${look.id}`, {
        method: "DELETE",
      });
      reload("Đã xóa outfit.");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function editCreator(creator) {
    setError("");
    setCreatorForm({
      ...creator,
      height_cm: creator.height_cm ?? "",
      weight_kg: creator.weight_kg ?? "",
      clothing_size: creator.clothing_size || "",
      style_tags: creator.style_tags || "",
      permission_reference: creator.permission_reference || "",
    });
  }

  function editLook(look) {
    setError("");
    setLookForm({
      ...look,
      creator_id: String(look.creator_id),
      occasion: look.occasion || "",
      style_tags: look.style_tags || "",
      notes: look.notes || "",
      product_slugs: look.products.map((product) => product.id),
    });
  }

  return (
    <main className="admin-products-page admin-creator-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">STYLIST / QUẢN TRỊ</p>
          <h1>Creator & outfit tham khảo</h1>
          <p className="admin-page-subtitle">
            Quản lý creator có quyền sử dụng dữ liệu và liên kết outfit với sản
            phẩm cửa hàng.
          </p>
        </div>
        <button
          className="admin-button admin-button-primary"
          type="button"
          onClick={() => {
            setError("");
            setCreatorForm({ ...emptyCreator });
          }}
        >
          <Icon name="plus" size={16} /> Thêm creator
        </button>
      </div>

      {(error || notice) && (
        <div
          className={error ? "admin-alert is-error" : "admin-alert is-success"}
          role={error ? "alert" : "status"}
        >
          {error || notice}
        </div>
      )}

      <section className="admin-stats creator-stats">
        <article className="admin-stat admin-stat-total">
          <span className="admin-stat-icon">
            <Icon name="user" size={18} />
          </span>
          <div>
            <strong>{creators.length}</strong>
            <span>Creator đã lưu</span>
          </div>
        </article>
        <article className="admin-stat admin-stat-active">
          <span className="admin-stat-icon">
            <Icon name="check" size={18} />
          </span>
          <div>
            <strong>{approvedCount}</strong>
            <span>Đủ quyền để AI tham khảo</span>
          </div>
        </article>
        <article className="admin-stat admin-stat-draft">
          <span className="admin-stat-icon">
            <Icon name="sparkle" size={18} />
          </span>
          <div>
            <strong>{looks.length}</strong>
            <span>Outfit tham khảo</span>
          </div>
        </article>
        <article className="admin-stat admin-stat-stock">
          <span className="admin-stat-icon">
            <Icon name="package" size={18} />
          </span>
          <div>
            <strong>{products.length}</strong>
            <span>Sản phẩm cửa hàng đang bán</span>
          </div>
        </article>
      </section>

      <section className="admin-product-panel creator-admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Danh sách creator</h2>
            <span>
              {loading
                ? "Đang tải dữ liệu..."
                : `${visibleCreators.length} / ${creators.length} creator`}
            </span>
          </div>
          <label className="admin-search">
            <Icon name="search" size={16} />
            <input
              aria-label="Tìm creator và outfit"
              placeholder="Tìm creator, phong cách hoặc outfit"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        </div>
        <div className="admin-table-scroll">
          <table className="admin-product-table creator-table">
            <thead>
              <tr>
                <th>Creator</th>
                <th>Số đo tự khai</th>
                <th>Phong cách</th>
                <th>Quyền sử dụng</th>
                <th>Outfit</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td className="admin-table-message" colSpan="6">
                    Đang tải dữ liệu...
                  </td>
                </tr>
              )}
              {!loading && !visibleCreators.length && (
                <tr>
                  <td className="admin-table-message" colSpan="6">
                    Chưa có creator phù hợp. Hãy thêm creator và xác minh quyền
                    sử dụng trước khi đưa vào AI.
                  </td>
                </tr>
              )}
              {!loading &&
                visibleCreators.map((creator) => (
                  <tr key={creator.id}>
                    <td>
                      <strong>{creator.display_name}</strong>
                      <small className="admin-cell-subtitle">
                        @{creator.tiktok_handle} ·{" "}
                        {creator.clothing_size || "Chưa có size"}
                      </small>
                      <a
                        className="creator-table-link"
                        href={creator.profile_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Mở hồ sơ TikTok ↗
                      </a>
                    </td>
                    <td>
                      {creator.height_cm ? `${creator.height_cm} cm` : "—"} /{" "}
                      {creator.weight_kg ? `${creator.weight_kg} kg` : "—"}
                    </td>
                    <td>{creator.style_tags || "—"}</td>
                    <td>
                      <span
                        className={`admin-status ${creator.permission_status === "approved" ? "status-active" : creator.permission_status === "revoked" ? "status-hidden" : "status-draft"}`}
                      >
                        {permissionLabels[creator.permission_status]}
                      </span>
                      <small className="admin-cell-subtitle">
                        {creator.status === "active"
                          ? "Đang hoạt động"
                          : "Đang ẩn"}
                      </small>
                    </td>
                    <td>{creator.look_count}</td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          className="admin-icon-button"
                          type="button"
                          title="Sửa creator"
                          aria-label={`Sửa ${creator.display_name}`}
                          onClick={() => editCreator(creator)}
                        >
                          <Icon name="edit" size={16} />
                        </button>
                        <button
                          className="admin-icon-button is-danger"
                          type="button"
                          title="Xóa creator"
                          aria-label={`Xóa ${creator.display_name}`}
                          onClick={() => deleteCreator(creator)}
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="admin-product-panel creator-admin-panel">
        <div className="admin-panel-heading">
          <div>
            <h2>Outfit và sản phẩm liên kết</h2>
            <span>
              {visibleLooks.length} outfit · Chỉ creator đã xác nhận quyền mới
              được AI sử dụng
            </span>
          </div>
          <button
            className="admin-button admin-button-quiet"
            type="button"
            onClick={() => {
              setError("");
              setLookForm({ ...emptyLook, product_slugs: [] });
            }}
            disabled={!creators.length || !products.length}
          >
            <Icon name="plus" size={15} /> Thêm outfit
          </button>
        </div>
        <div className="creator-look-list">
          {loading && <p className="admin-empty-note">Đang tải outfit...</p>}
          {!loading && !visibleLooks.length && (
            <p className="admin-empty-note">
              Chưa có outfit. Thêm liên kết video TikTok và chọn các sản phẩm
              tương ứng trong cửa hàng.
            </p>
          )}
          {!loading &&
            visibleLooks.map((look) => (
              <article className="creator-look-row" key={look.id}>
                <div className="creator-look-info">
                  <strong>{look.title}</strong>
                  <span>
                    {look.creator_name} · @{look.tiktok_handle}
                  </span>
                  <small>
                    {[look.occasion, look.style_tags]
                      .filter(Boolean)
                      .join(" · ") || "Chưa gắn dịp/phong cách"}
                  </small>
                  <div className="creator-look-products">
                    {look.products.map((product) => (
                      <span key={product.id}>{product.name}</span>
                    ))}
                  </div>
                </div>
                <div className="creator-look-actions">
                  <span
                    className={`admin-status ${look.status === "active" ? "status-active" : "status-hidden"}`}
                  >
                    {look.status === "active" ? "Đang hoạt động" : "Đang ẩn"}
                  </span>
                  <a
                    className="admin-button admin-button-quiet"
                    href={look.video_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Xem TikTok ↗
                  </a>
                  <button
                    className="admin-icon-button"
                    type="button"
                    title="Sửa outfit"
                    aria-label={`Sửa outfit ${look.title}`}
                    onClick={() => editLook(look)}
                  >
                    <Icon name="edit" size={16} />
                  </button>
                  <button
                    className="admin-icon-button is-danger"
                    type="button"
                    title="Xóa outfit"
                    aria-label={`Xóa outfit ${look.title}`}
                    onClick={() => deleteLook(look)}
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              </article>
            ))}
        </div>
      </section>

      {creatorForm && (
        <CreatorForm
          key={creatorForm.id || "new-creator"}
          creator={creatorForm}
          saving={saving}
          onClose={() => setCreatorForm(null)}
          onSubmit={saveCreator}
        />
      )}
      {lookForm && (
        <LookForm
          key={lookForm.id || "new-look"}
          look={lookForm}
          creators={creators}
          products={products}
          saving={saving}
          onClose={() => setLookForm(null)}
          onSubmit={saveLook}
        />
      )}
    </main>
  );
}
