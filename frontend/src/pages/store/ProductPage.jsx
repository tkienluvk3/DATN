import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import Icon from "../../components/Icon.jsx";
import ProductCard from "../../components/ProductCard.jsx";
import useProducts from "../../hooks/useProducts.js";
import { formatPrice } from "../../utils/formatPrice.js";
import { API_URL } from "../../utils/adminApi.js";

function formatDescription(description) {
  const text = String(description || "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\s*([⭐🌈✨📍])\s*/gu, "\n$1 ")
    .trim();

  const sections = text.split(/\n+/).filter(Boolean);
  const paragraphs = [];
  for (const section of sections) {
    const sentences = section
      .split(/(?<=[.!?])\s+(?=\p{Lu})/u)
      .map((sentence) => sentence.trim())
      .filter(Boolean);
    for (const sentence of sentences) {
      const previous = paragraphs[paragraphs.length - 1];
      if (
        previous &&
        /^(?:kích thước|chất liệu|màu sắc|hướng dẫn giặt|dịch vụ sau bán hàng)\s*[:：]?$/iu.test(
          previous,
        )
      ) {
        paragraphs[paragraphs.length - 1] = `${previous} ${sentence}`;
      } else if (previous && /\b(?:S|M|L|XL|XXL|XXXL)\.$/i.test(previous)) {
        paragraphs[paragraphs.length - 1] = `${previous} ${sentence}`;
      } else {
        paragraphs.push(sentence);
      }
    }
  }
  return paragraphs;
}

export default function ProductPage({ favorites, toggleFavorite, notify }) {
  const { productId } = useParams();
  const location = useLocation();
  const { products, loading, error } = useProducts();
  const product = products.find((item) => item.id === productId);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);

  if (loading)
    return (
      <main className="container store-products-message" role="status">
        Đang tải sản phẩm...
      </main>
    );

  if (error)
    return (
      <main className="container store-products-message is-error" role="alert">
        {error}
      </main>
    );

  if (!product)
    return (
      <main className="container page-not-found">
        <p className="eyebrow">SẢN PHẨM KHÔNG TÌM THẤY</p>
        <h1>Món đồ này chưa có trong tủ MÂY.</h1>
        <Link className="button button-dark" to="/kham-pha">
          Khám phá sản phẩm
        </Link>
      </main>
    );

  const productStyles = Array.isArray(product.styles)
    ? product.styles
    : product.style
      ? [product.style]
      : [];
  const descriptionParts = formatDescription(product.description);
  const visibleDescriptionParts = descriptionExpanded
    ? descriptionParts
    : descriptionParts.slice(0, 4);
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const relatedProducts = products
    .filter((item) => {
      const itemStyles = Array.isArray(item.styles)
        ? item.styles
        : item.style
          ? [item.style]
          : [];
      return (
        item.id !== product.id &&
        productStyles.some((style) => itemStyles.includes(style))
      );
    })
    .slice(0, 3);
  const affiliateClickUrl = product.affiliateUrl
    ? `${API_URL}/api/affiliate/products/${encodeURIComponent(product.id)}/click`
    : null;

  return (
    <main className="product-detail-page container-fluid">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        {location.state?.returnTo && (
          <>
            <Link to={location.state.returnTo}>Quay lại Stylist</Link>
            <span>/</span>
          </>
        )}
        <Link to="/">Trang chủ</Link>
        <span>/</span>
        <Link to="/kham-pha">Khám phá</Link>
        <span>/</span>
        <span>{product.name}</span>
      </nav>
      <div className="product-detail">
        <div className={`product-detail-image ${product.tone}`}>
          {product.image && <img src={product.image} alt={product.name} />}
        </div>
        <section className="product-detail-info">
          <p className="eyebrow">
            {product.partner.toLocaleUpperCase("vi")} · ĐỐI TÁC MÂY
          </p>
          <h1>{product.name}</h1>
          <p className="product-detail-style">
            {productStyles.length > 0 ? (
              <>
                {productStyles.join(" · ")} <span>·</span>{" "}
              </>
            ) : null}
            {product.category}
          </p>
          <div className="product-detail-price">
            {formatPrice(product.price)}
            {product.oldPrice && <del>{formatPrice(product.oldPrice)}</del>}
          </div>
          <section className="product-description-section">
            <h2>Mô tả sản phẩm</h2>
            <div className="product-detail-description">
              {visibleDescriptionParts.length > 0 ? (
                visibleDescriptionParts.map((paragraph, index) => (
                  <p key={`${index}-${paragraph}`}>{paragraph}</p>
                ))
              ) : (
                <p>Thông tin sản phẩm đang được cập nhật.</p>
              )}
            </div>
            {descriptionParts.length > 4 && (
              <button
                className="product-description-toggle"
                type="button"
                aria-expanded={descriptionExpanded}
                onClick={() => setDescriptionExpanded((expanded) => !expanded)}
              >
                {descriptionExpanded ? "Thu gọn" : "Xem thêm"}
              </button>
            )}
          </section>
          <section className="product-variants" aria-labelledby="product-variants-title">
            <div className="product-section-heading">
              <h2 id="product-variants-title">Size, màu sắc và số lượng</h2>
              <p>Số lượng tham khảo do cửa hàng đối tác cung cấp.</p>
            </div>
            {variants.length > 0 ? (
              <div className="product-variants-table-wrap">
                <table className="product-variants-table">
                  <thead>
                    <tr>
                      <th scope="col">Size</th>
                      <th scope="col">Màu sắc</th>
                      <th scope="col">Tình trạng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {variants.map((variant, index) => {
                      const quantity = Number(variant.stock_quantity) || 0;
                      return (
                        <tr
                          key={`${variant.color}-${variant.size}-${index}`}
                        >
                          <td>{variant.size || "Không phân size"}</td>
                          <td>{variant.color || "Chưa cập nhật"}</td>
                          <td>
                            <span
                              className={
                                quantity > 0
                                  ? "product-variant-stock"
                                  : "product-variant-stock is-empty"
                              }
                            >
                              {quantity > 0
                                ? `${quantity} còn`
                                : "Hết hàng (0)"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="product-variants-empty">
                Đối tác chưa cập nhật thông tin size, màu sắc và số lượng.
              </p>
            )}
          </section>
          <div className="detail-note">
            <Icon name="check" size={17} /> Sản phẩm được cung cấp bởi cửa hàng
            đối tác.
          </div>
          <div className="product-detail-actions">
            {affiliateClickUrl && (
              <a
                className="button button-dark"
                href={affiliateClickUrl}
                target="_blank"
                rel="noreferrer sponsored"
                onClick={() =>
                  notify("Bạn đang được chuyển tới cửa hàng đối tác.")
                }
              >
                Mua tại cửa hàng đối tác <Icon name="arrow" size={18} />
              </a>
            )}
            <button
              className={
                favorites.includes(product.id)
                  ? "detail-favorite is-favorite"
                  : "detail-favorite"
              }
              type="button"
              aria-pressed={favorites.includes(product.id)}
              onClick={() => toggleFavorite(product.id)}
            >
              <Icon name="heart" size={19} />
              {favorites.includes(product.id) ? "Đã lưu" : "Lưu yêu thích"}
            </button>
          </div>
          {affiliateClickUrl ? (
            <p className="detail-disclosure">
              MÂY có thể nhận hoa hồng khi bạn mua hàng qua liên kết đối tác.
              Giá và tình trạng sản phẩm được xác nhận tại website của cửa hàng.
            </p>
          ) : (
            <p className="detail-disclosure">
              Liên kết mua hàng đang được cập nhật.
            </p>
          )}
        </section>
      </div>
      {relatedProducts.length > 0 && (
        <section className="related-products section-wrap">
          <div className="section-heading">
            <div>
              <p className="eyebrow">CÓ THỂ BẠN CŨNG THÍCH</p>
              <h2>
                Cùng phong cách <em>{productStyles.join(" · ")}.</em>
              </h2>
            </div>
            <Link className="text-link" to="/kham-pha">
              Khám phá thêm <Icon name="arrow" size={17} />
            </Link>
          </div>
          <div className="product-grid">
            {relatedProducts.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                isFavorite={favorites.includes(item.id)}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
