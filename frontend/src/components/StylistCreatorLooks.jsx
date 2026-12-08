import { Link } from "react-router-dom";
import Icon from "./Icon.jsx";

export default function StylistCreatorLooks({ creatorLooks }) {
  if (!creatorLooks?.length) return null;
  return (
  <section
    className="stylist-creator-look-list"
    aria-label="Outfit tham khảo từ creator"
  >
    <p className="stylist-step">OUTFIT TỪ CREATOR CÓ SỐ ĐO TƯƠNG ĐỒNG</p>
    {creatorLooks.map((look) => (
      <article className="stylist-creator-look" key={look.id}>
        <strong>{look.title}</strong>
        <span>
          {look.creator.name} · @{look.creator.handle}
        </span>
        {look.matchLabel && <small>Số đo creator · {look.matchLabel}</small>}
        {[look.occasion, look.style_tags].filter(Boolean).length >
          0 && (
          <small>
            {[look.occasion, look.style_tags]
              .filter(Boolean)
              .join(" · ")}
          </small>
        )}
        <div className="stylist-creator-look-products">
          {look.products.map((product) => (
            <Link
              key={product.id}
              to={`/san-pham/${encodeURIComponent(product.id)}`}
            >
              {product.name}
            </Link>
          ))}
        </div>
        <a href={look.video_url} target="_blank" rel="noreferrer">
          Xem video TikTok <Icon name="arrow" size={13} />
        </a>
      </article>
    ))}
    <p className="stylist-creator-look-note">
      Bạn có thể đối chiếu bảng size của từng sản phẩm khi chọn đồ.
    </p>
  </section>
  );
}
