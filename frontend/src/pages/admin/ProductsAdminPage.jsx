import { useEffect, useMemo, useState } from "react";
import Icon from "../../components/Icon.jsx";
import { adminRequest } from "../../utils/adminApi.js";
const emptyProduct = {
  name: "",
  category_id: "",
  brand_id: "",
  style_ids: [],
  variants: [],
  description: "",
  material: "",
  gender_target: "unisex",
  base_price: "",
  sale_price: "",
  affiliate_url: "",
  status: "draft",
  image_url: "",
};

const statusLabels = {
  draft: "Bản nháp",
  active: "Đang bán",
  hidden: "Đã ẩn",
  out_of_stock: "Hết hàng",
};

const currency = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

function ProductForm({
  product,
  options,
  saving,
  error,
  onClose,
  onSubmit,
  onCreateCategory,
}) {
  const [form, setForm] = useState(product);
  const [categoryName, setCategoryName] = useState("");
  const [addingCategory, setAddingCategory] = useState(false);
  const [categorySaving, setCategorySaving] = useState(false);
  const [categoryError, setCategoryError] = useState("");

  function updateField(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  function toggleStyle(styleId) {
    const id = String(styleId);
    setForm((current) => {
      const selected = (current.style_ids || []).map(String);
      return {
        ...current,
        style_ids: selected.includes(id)
          ? selected.filter((item) => item !== id)
          : [...selected, id],
      };
    });
  }

  function addVariant() {
    setForm((current) => ({
      ...current,
      variants: [
        ...(current.variants || []),
        { id: null, size: "", color: "", stock_quantity: 0 },
      ],
    }));
  }

  function updateVariant(index, field, value) {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, variantIndex) =>
        variantIndex === index ? { ...variant, [field]: value } : variant,
      ),
    }));
  }

  function removeNewVariant(index) {
    setForm((current) => ({
      ...current,
      variants: current.variants.filter(
        (variant, variantIndex) =>
          variantIndex !== index || variant.id != null,
      ),
    }));
  }

  async function createCategory(event) {
    event.preventDefault();
    setCategorySaving(true);
    setCategoryError("");
    try {
      const category = await onCreateCategory(categoryName);
      setForm((current) => ({ ...current, category_id: String(category.id) }));
      setCategoryName("");
      setAddingCategory(false);
    } catch (requestError) {
      setCategoryError(requestError.message);
    } finally {
      setCategorySaving(false);
    }
  }

  return (
    <div
      className="admin-modal-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section
        className="admin-product-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-form-title"
      >
        <div className="admin-modal-heading">
          <div>
            <p className="admin-eyebrow">KHO SẢN PHẨM</p>
            <h2 id="product-form-title">
              {product.id ? "Chỉnh sửa sản phẩm" : "Thêm sản phẩm mới"}
            </h2>
          </div>
          <button
            className="admin-icon-button"
            type="button"
            onClick={onClose}
            aria-label="Đóng biểu mẫu"
            title="Đóng"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
        {error && (
          <div className="admin-alert is-error" role="alert">
            {error}
          </div>
        )}
        <form
          className="admin-product-form"
          onSubmit={(event) => onSubmit(event, form)}
        >
          {options.categories.length === 0 && (
            <p className="admin-alert is-error admin-form-wide">
              Database chưa có danh mục đang hoạt động. Hãy thêm danh mục trước
              khi tạo sản phẩm.
            </p>
          )}
          <label className="admin-form-field admin-form-wide">
            <span>
              Tên sản phẩm <b>*</b>
            </span>
            <input
              name="name"
              value={form.name}
              onChange={updateField}
              maxLength={200}
              required
              autoFocus
            />
          </label>
          <label className="admin-form-field">
            <span>
              Danh mục <b>*</b>
            </span>
            <select
              name="category_id"
              value={form.category_id}
              onChange={updateField}
              required
            >
              <option value="">Chọn danh mục</option>
              {options.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            {addingCategory ? (
              <form className="admin-inline-create" onSubmit={createCategory}>
                <input
                  aria-label="Tên danh mục mới"
                  value={categoryName}
                  onChange={(event) => setCategoryName(event.target.value)}
                  placeholder="Tên danh mục"
                  maxLength={120}
                  required
                />
                <button
                  type="submit"
                  className="admin-mini-button"
                  disabled={categorySaving}
                >
                  {categorySaving ? "..." : "Lưu"}
                </button>
                <button
                  type="button"
                  className="admin-mini-cancel"
                  onClick={() => setAddingCategory(false)}
                  aria-label="Hủy tạo danh mục"
                >
                  Hủy
                </button>
                {categoryError && (
                  <small className="admin-inline-error">{categoryError}</small>
                )}
              </form>
            ) : (
              <button
                className="admin-add-category"
                type="button"
                onClick={() => setAddingCategory(true)}
              >
                <Icon name="plus" size={13} /> Tạo danh mục mới
              </button>
            )}
          </label>
          <label className="admin-form-field">
            <span>Thương hiệu</span>
            <select
              name="brand_id"
              value={form.brand_id}
              onChange={updateField}
            >
              <option value="">Chưa gán thương hiệu</option>
              {options.brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
          </label>
          <div className="admin-form-field admin-form-wide">
            <span>Phong cách</span>
            <div className="admin-style-options" role="group" aria-label="Phong cách sản phẩm">
              {options.styles.map((style) => {
                const selected = (form.style_ids || [])
                  .map(String)
                  .includes(String(style.id));
                return (
                  <label
                    className={`admin-style-option${style.status !== "active" && !selected ? " is-disabled" : ""}`}
                    key={style.id}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={style.status !== "active" && !selected}
                      onChange={() => toggleStyle(style.id)}
                    />
                    <span>
                      {style.name}
                      {style.status !== "active" && " (đang ẩn)"}
                    </span>
                  </label>
                );
              })}
              {options.styles.length === 0 && (
                <small>Chưa có phong cách. Hãy thêm trong mục Phong cách.</small>
              )}
            </div>
            <small className="admin-cell-subtitle">
              Có thể chọn nhiều phong cách; nhãn này giúp Stylist AI gợi ý sát gu hơn.
            </small>
          </div>
          <div className="admin-form-field admin-form-wide">
            <div className="admin-variant-heading">
              <span>Biến thể và tồn kho</span>
              <button
                className="admin-add-category"
                type="button"
                onClick={addVariant}
              >
                <Icon name="plus" size={13} /> Thêm biến thể
              </button>
            </div>
            <small className="admin-cell-subtitle">
              Mỗi dòng là một tổ hợp size và màu sắc; nhập số lượng đang có theo đối tác.
              Đặt số lượng 0 nếu biến thể đã hết.
            </small>
            {(form.variants || []).length === 0 ? (
              <p className="admin-variant-empty">
                Chưa có biến thể; tồn kho sản phẩm hiện là 0.
              </p>
            ) : (
              <div className="admin-variant-list">
                {form.variants.map((variant, index) => (
                  <div
                    className="admin-variant-row"
                    key={variant.id || `new-${index}`}
                  >
                    <label className="admin-form-field">
                      <span>Size</span>
                      <input
                        value={variant.size || ""}
                        onChange={(event) =>
                          updateVariant(index, "size", event.target.value)
                        }
                        maxLength={80}
                        placeholder="S, M, L hoặc Freesize"
                        required={variant.id == null}
                      />
                    </label>
                    <label className="admin-form-field">
                      <span>Màu sắc</span>
                      <input
                        value={variant.color || ""}
                        onChange={(event) =>
                          updateVariant(index, "color", event.target.value)
                        }
                        maxLength={80}
                        placeholder="Đen, Be..."
                        required={variant.id == null}
                      />
                    </label>
                    <label className="admin-form-field">
                      <span>Số lượng</span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={variant.stock_quantity ?? ""}
                        onChange={(event) =>
                          updateVariant(
                            index,
                            "stock_quantity",
                            event.target.value,
                          )
                        }
                        required
                      />
                    </label>
                    {variant.id == null ? (
                      <button
                        className="admin-mini-cancel admin-variant-remove"
                        type="button"
                        onClick={() => removeNewVariant(index)}
                        aria-label={`Xóa biến thể mới ${index + 1}`}
                      >
                        Xóa
                      </button>
                    ) : (
                      <span className="admin-variant-saved" aria-label="Biến thể đã lưu">
                        Đã lưu
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          <label className="admin-form-field">
            <span>
              Giá gốc <b>*</b>
            </span>
            <input
              name="base_price"
              type="number"
              min="0"
              step="1000"
              value={form.base_price}
              onChange={updateField}
              required
            />
          </label>
          <label className="admin-form-field">
            <span>Giá khuyến mãi</span>
            <input
              name="sale_price"
              type="number"
              min="0"
              step="1000"
              value={form.sale_price}
              onChange={updateField}
            />
          </label>
          <label className="admin-form-field admin-form-wide">
            <span>Link mua hàng / affiliate</span>
            <input
              name="affiliate_url"
              type="url"
              value={form.affiliate_url}
              onChange={updateField}
              maxLength={2048}
              placeholder="https://..."
            />
            <small className="admin-cell-subtitle">
              Dán link affiliate HTTPS. Lượt khách bấm mua sẽ được ghi nhận
              trong mục Affiliate.
            </small>
          </label>
          <label className="admin-form-field">
            <span>Chất liệu</span>
            <input
              name="material"
              value={form.material}
              onChange={updateField}
              maxLength={120}
              placeholder="Ví dụ: Linen, cotton"
            />
          </label>
          <label className="admin-form-field">
            <span>Đối tượng</span>
            <select
              name="gender_target"
              value={form.gender_target}
              onChange={updateField}
            >
              <option value="unisex">Unisex</option>
              <option value="women">Nữ</option>
              <option value="men">Nam</option>
              <option value="kids">Trẻ em</option>
            </select>
          </label>
          <label className="admin-form-field">
            <span>Trạng thái</span>
            <select name="status" value={form.status} onChange={updateField}>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="admin-form-field admin-form-wide">
            <span>Đường dẫn ảnh chính</span>
            <input
              name="image_url"
              type="url"
              value={form.image_url}
              onChange={updateField}
              placeholder="https://..."
            />
          </label>
          <label className="admin-form-field admin-form-wide">
            <span>Mô tả</span>
            <textarea
              name="description"
              rows="3"
              value={form.description}
              onChange={updateField}
            />
          </label>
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
              disabled={saving || options.categories.length === 0}
            >
              {saving
                ? "Đang lưu..."
                : product.id
                  ? "Lưu thay đổi"
                  : "Thêm sản phẩm"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function ProductsAdminPage() {
  const [products, setProducts] = useState([]);
  const [options, setOptions] = useState({
    categories: [],
    brands: [],
    styles: [],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [formProduct, setFormProduct] = useState(null);

  async function loadProducts() {
    const data = await adminRequest("/api/admin/products");
    setProducts(data);
  }

  async function createCategory(name) {
    const category = await adminRequest("/api/admin/categories", {
      method: "POST",
      body: JSON.stringify({ name }),
    });
    setOptions((current) => ({
      ...current,
      categories: [...current.categories, category],
    }));
    return category;
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      adminRequest("/api/admin/products"),
      adminRequest("/api/admin/product-options"),
    ])
      .then(([productData, optionData]) => {
        if (!active) return;
        setProducts(productData);
        setOptions(optionData);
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
  }, []);

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("vi");
    return products.filter((product) => {
      const matchesStatus =
        statusFilter === "all" || product.status === statusFilter;
      const searchable =
        `${product.name} ${product.category_name || ""} ${product.brand_name || ""} ${(product.styles || []).join(" ")}`.toLocaleLowerCase(
          "vi",
        );
      return (
        matchesStatus &&
        (!normalizedQuery || searchable.includes(normalizedQuery))
      );
    });
  }, [products, query, statusFilter]);

  const activeCount = products.filter(
    (product) => product.status === "active",
  ).length;
  const draftCount = products.filter(
    (product) => product.status === "draft",
  ).length;
  const outOfStockCount = products.filter(
    (product) =>
      product.status === "out_of_stock" || Number(product.stock_quantity) === 0,
  ).length;

  function openCreateForm() {
    setNotice("");
    setFormProduct({ ...emptyProduct });
  }

  function openEditForm(product) {
    setNotice("");
    setFormProduct({
      ...emptyProduct,
      ...product,
      category_id: String(product.category_id),
      brand_id: product.brand_id ? String(product.brand_id) : "",
      style_ids: Array.isArray(product.style_ids)
        ? product.style_ids.map(String)
        : [],
      variants: Array.isArray(product.variants)
        ? product.variants.map((variant) => ({
            ...variant,
            stock_quantity: String(variant.stock_quantity ?? 0),
          }))
        : [],
      base_price: String(product.base_price),
      sale_price: product.sale_price == null ? "" : String(product.sale_price),
      affiliate_url: product.affiliate_url || "",
      image_url: product.image_url || "",
      description: product.description || "",
      material: product.material || "",
    });
  }

  async function submitProduct(event, form) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const editing = Boolean(form.id);
      const payload = {
        ...form,
        category_id: Number(form.category_id),
        brand_id: form.brand_id ? Number(form.brand_id) : null,
        style_ids: (form.style_ids || []).map(Number),
        variants: (form.variants || []).map((variant) => ({
          id: variant.id ?? null,
          size: variant.size || "",
          color: variant.color || "",
          stock_quantity: Number(variant.stock_quantity),
        })),
        base_price: Number(form.base_price),
        sale_price: form.sale_price === "" ? null : Number(form.sale_price),
      };
      await adminRequest(
        editing ? `/api/admin/products/${form.id}` : "/api/admin/products",
        {
          method: editing ? "PUT" : "POST",
          body: JSON.stringify(payload),
        },
      );
      await loadProducts();
      setFormProduct(null);
      setNotice(editing ? "Đã cập nhật sản phẩm." : "Đã thêm sản phẩm mới.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct(product) {
    if (!window.confirm(`Xóa sản phẩm “${product.name}”?`)) return;
    setError("");
    setNotice("");
    try {
      await adminRequest(`/api/admin/products/${product.id}`, {
        method: "DELETE",
      });
      await loadProducts();
      setNotice("Đã xóa sản phẩm.");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <main className="admin-products-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">
            DANH MỤC <span>/</span> SẢN PHẨM
          </p>
          <h1>Quản lý sản phẩm</h1>
          <p className="admin-page-subtitle">
            Theo dõi danh mục, giá bán và tình trạng kho hàng của MÂY.
          </p>
        </div>
        <button
          className="admin-button admin-button-primary"
          type="button"
          onClick={openCreateForm}
        >
          <Icon name="plus" size={17} /> Thêm sản phẩm
        </button>
      </div>

      <section className="admin-stats" aria-label="Tổng quan sản phẩm">
        <article className="admin-stat admin-stat-total">
          <span className="admin-stat-icon">
            <Icon name="package" size={19} />
          </span>
          <div>
            <strong>{products.length}</strong>
            <span>Tổng sản phẩm</span>
          </div>
        </article>
        <article className="admin-stat admin-stat-active">
          <span className="admin-stat-icon">
            <Icon name="check" size={19} />
          </span>
          <div>
            <strong>{activeCount}</strong>
            <span>Đang kinh doanh</span>
          </div>
        </article>
        <article className="admin-stat admin-stat-draft">
          <span className="admin-stat-icon">
            <Icon name="edit" size={18} />
          </span>
          <div>
            <strong>{draftCount}</strong>
            <span>Bản nháp</span>
          </div>
        </article>
        <article className="admin-stat admin-stat-stock">
          <span className="admin-stat-icon">
            <Icon name="filter" size={18} />
          </span>
          <div>
            <strong>{outOfStockCount}</strong>
            <span>Hết hàng / chưa có tồn</span>
          </div>
        </article>
      </section>

      {(error || notice) && (
        <div
          className={error ? "admin-alert is-error" : "admin-alert is-success"}
          role="status"
        >
          {error || notice}
        </div>
      )}

      <section className="admin-product-panel" aria-label="Danh sách sản phẩm">
        <div className="admin-panel-heading">
          <div>
            <h2>Danh sách sản phẩm</h2>
            <span>
              {loading
                ? "Đang đồng bộ dữ liệu..."
                : `${visibleProducts.length} / ${products.length} sản phẩm`}
            </span>
          </div>
          <div className="admin-product-filters">
            <label className="admin-search">
              <Icon name="search" size={17} />
              <input
                aria-label="Tìm sản phẩm"
                placeholder="Tìm tên, danh mục, thương hiệu"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <label className="admin-status-filter">
              <select
                aria-label="Lọc trạng thái"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="all">Tất cả trạng thái</option>
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="admin-table-scroll">
          <table className="admin-product-table">
            <thead>
              <tr>
                <th>Sản phẩm</th>
                <th>Danh mục / thương hiệu</th>
                <th>Giá bán</th>
                <th>Tồn kho</th>
                <th>Trạng thái</th>
                <th aria-label="Thao tác"></th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td className="admin-table-message" colSpan="6">
                    Đang tải sản phẩm từ cơ sở dữ liệu...
                  </td>
                </tr>
              )}
              {!loading && error && products.length === 0 && (
                <tr>
                  <td className="admin-table-message" colSpan="6">
                    Không thể tải dữ liệu. Hãy kiểm tra backend và kết nối
                    MySQL.
                  </td>
                </tr>
              )}
              {!loading && !error && visibleProducts.length === 0 && (
                <tr>
                  <td className="admin-table-message" colSpan="6">
                    {products.length
                      ? "Không có sản phẩm phù hợp với bộ lọc."
                      : "Chưa có sản phẩm trong cơ sở dữ liệu."}
                  </td>
                </tr>
              )}
              {!loading &&
                visibleProducts.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <div className="admin-product-cell">
                        <div className="admin-product-thumb">
                          {product.image_url ? (
                            <img src={product.image_url} alt="" />
                          ) : (
                            <Icon name="package" size={20} />
                          )}
                        </div>
                        <div>
                          <strong>{product.name}</strong>
                          <small>
                            #{product.id} · {product.gender_target}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <strong className="admin-category-name">
                        {product.category_name || "Chưa phân loại"}
                      </strong>
                      <small className="admin-cell-subtitle">
                        {product.brand_name || "Chưa gán thương hiệu"}
                      </small>
                      {product.styles?.length > 0 && (
                        <small className="admin-cell-subtitle">
                          {product.styles.join(" · ")}
                        </small>
                      )}
                    </td>
                    <td>
                      <strong>
                        {currency.format(
                          Number(product.sale_price ?? product.base_price),
                        )}
                      </strong>
                      {product.sale_price != null && (
                        <small className="admin-cell-subtitle">
                          <del>
                            {currency.format(Number(product.base_price))}
                          </del>
                        </small>
                      )}
                    </td>
                    <td>
                      <span
                        className={
                          Number(product.stock_quantity) > 0
                            ? "admin-stock-value"
                            : "admin-stock-value is-empty"
                        }
                      >
                        {Number(product.stock_quantity) || 0}
                      </span>
                      <small className="admin-cell-subtitle">từ biến thể</small>
                    </td>
                    <td>
                      <span className={`admin-status status-${product.status}`}>
                        {statusLabels[product.status] || product.status}
                      </span>
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          className="admin-icon-button"
                          type="button"
                          title="Chỉnh sửa sản phẩm"
                          aria-label={`Chỉnh sửa ${product.name}`}
                          onClick={() => openEditForm(product)}
                        >
                          <Icon name="edit" size={17} />
                        </button>
                        <button
                          className="admin-icon-button is-danger"
                          type="button"
                          title="Xóa sản phẩm"
                          aria-label={`Xóa ${product.name}`}
                          onClick={() => deleteProduct(product)}
                        >
                          <Icon name="trash" size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="admin-data-note">
        Ảnh chính lấy từ <code>product_images</code>; tồn kho được cộng từ{" "}
        <code>product_variants</code>.
      </p>

      {formProduct && (
        <ProductForm
          product={formProduct}
          options={options}
          saving={saving}
          error={error}
          onClose={() => !saving && setFormProduct(null)}
          onSubmit={submitProduct}
          onCreateCategory={createCategory}
        />
      )}
    </main>
  );
}
