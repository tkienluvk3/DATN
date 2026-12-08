import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Icon from "../../components/Icon.jsx";
import ProductCard from "../../components/ProductCard.jsx";
import StylistCreatorLooks from "../../components/StylistCreatorLooks.jsx";
import VirtualTryOn from "../../components/VirtualTryOn.jsx";
import {
  clearCustomerSession,
  customerRequest,
} from "../../utils/customerApi.js";

const welcomeMessage =
  "Chào bạn, mình là MÂY Stylist. Hãy kể cho mình dịp bạn cần mặc và phong cách bạn yêu thích nhé.";

const selectionStoragePrefix = "may_stylist_selection:";

function readStoredSelection(conversationId) {
  if (!conversationId) return null;
  try {
    const value = sessionStorage.getItem(`${selectionStoragePrefix}${conversationId}`);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

function writeStoredSelection(conversationId, selection, selectedProducts) {
  if (!conversationId) return;
  try {
    sessionStorage.setItem(
      `${selectionStoragePrefix}${conversationId}`,
      JSON.stringify({ selection, selectedProducts }),
    );
  } catch {
    // The conversation remains usable even if browser storage is unavailable.
  }
}

function clearStoredSelection(conversationId) {
  if (!conversationId) return;
  try {
    sessionStorage.removeItem(`${selectionStoragePrefix}${conversationId}`);
  } catch {
    // Ignore unavailable browser storage.
  }
}

function formatDate(value) {
  return new Date(value).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
  });
}

export default function StylistPage({ favorites, toggleFavorite }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [customer, setCustomer] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [selection, setSelection] = useState(null);
  const requestSequence = useRef(0);
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [input, setInput] = useState("");
  const [consent, setConsent] = useState(false);
  const [shareMeasurements, setShareMeasurements] = useState(false);
  const [loadedRoute, setLoadedRoute] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef(null);
  const navigate = useNavigate();
  const requestedConversation = searchParams.get("conversation");
  const isNewConversation = searchParams.get("new") === "1";
  const routeKey = requestedConversation || (isNewConversation ? "new" : "latest");
  const loading = loadedRoute !== routeKey;
  const currentSelection = selection?.conversationId === conversationId ? selection : null;
  const recommendations = currentSelection?.products;
  const creatorLooks = currentSelection?.creatorLooks;
  const outfit = useMemo(
    () =>
      (recommendations || []).filter((product) =>
        selectedProducts.includes(product.id),
      ),
    [recommendations, selectedProducts],
  );

  useEffect(() => {
    let active = true;
    if (!localStorage.getItem("may_customer_token")) {
      navigate("/dang-nhap?next=%2Fstylist", { replace: true });
      return () => {
        active = false;
      };
    }

    Promise.all([
      customerRequest("/api/customer/me"),
      customerRequest("/api/customer/stylist/conversations"),
    ])
      .then(async ([profile, history]) => {
        if (!active) return;
        setCustomer(profile);
        setConversations(history);
        const selected = history.find(
          (conversation) => String(conversation.id) === requestedConversation,
        );
        if (selected) {
          const detail = await customerRequest(
            `/api/customer/stylist/conversations/${selected.id}`,
          );
          if (!active) return;
          setConversationId(selected.id);
          setMessages(
            detail.messages.map((message, index) => ({
              id: `${message.created_at}-${index}`,
              role: message.role,
              content: message.content,
            })),
          );
          const stored = readStoredSelection(selected.id);
          setSelection(stored?.selection || null);
          setSelectedProducts(stored?.selectedProducts || []);
        } else if (
          history.length &&
          !requestedConversation &&
          !isNewConversation
        ) {
          const latest = await customerRequest(
            "/api/customer/stylist/conversations/latest",
          );
          if (!active) return;
          setConversationId(latest.conversation_id);
          setMessages(
            latest.messages.map((message, index) => ({
              id: `${message.created_at}-${index}`,
              role: message.role,
              content: message.content,
            })),
          );
          const stored = readStoredSelection(latest.conversation_id);
          setSelection(stored?.selection || null);
          setSelectedProducts(stored?.selectedProducts || []);
        } else {
          setConversationId(null);
          setMessages([
            { id: "welcome", role: "assistant", content: welcomeMessage },
          ]);
          setSelection(null);
          setSelectedProducts([]);
        }
      })
      .catch((requestError) => {
        if (!active) return;
        if (
          requestError.message.includes("Phiên") ||
          requestError.message.includes("đăng nhập")
        ) {
          clearCustomerSession();
          navigate("/dang-nhap?next=%2Fstylist", { replace: true });
        } else setError(requestError.message);
      })
      .finally(() => {
        if (active) {
          setLoadedRoute(routeKey);
          setSending(false);
        }
      });
    return () => {
      active = false;
      requestSequence.current += 1;
    };
  }, [navigate, requestedConversation, isNewConversation, routeKey]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  useEffect(() => {
    if (selection?.conversationId === conversationId) {
      writeStoredSelection(conversationId, selection, selectedProducts);
    }
  }, [conversationId, selectedProducts, selection]);

  async function sendMessage(event) {
    event.preventDefault();
    const message = input.trim();
    if (!message || sending) return;
    if (!consent) {
      setError("Vui lòng đồng ý gửi nội dung trò chuyện cho AI để tiếp tục.");
      return;
    }

    const sequence = ++requestSequence.current;
    const pendingId = `user-${sequence}-${Date.now()}`;
    if (conversationId) clearStoredSelection(conversationId);
    setSelection(null);
    setSelectedProducts([]);
    setError("");
    setInput("");
    setSending(true);
    setMessages((current) => [
      ...current,
      { id: pendingId, role: "user", content: message },
    ]);
    try {
      const result = await customerRequest("/api/customer/stylist/chat", {
        method: "POST",
        body: JSON.stringify({
          message,
          conversation_id: conversationId,
          consent,
          preferences: {
            ...(shareMeasurements && customer?.height_cm
              ? { height_cm: customer.height_cm }
              : {}),
            ...(shareMeasurements && customer?.weight_kg
              ? { weight_kg: customer.weight_kg }
              : {}),
          },
        }),
        signal: AbortSignal.timeout(70000),
      });
      if (sequence !== requestSequence.current) return;
      setConversationId(result.conversation_id);
      setMessages((current) => [
        ...current,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: result.reply,
        },
      ]);
      setSelection({
        conversationId: result.conversation_id,
        products: result.products || [],
        creatorLooks: result.creatorLooks || [],
        criteria: result.criteria || [],
      });
      setConversations((current) => [
        { id: result.conversation_id, preview: result.reply, updated_at: new Date().toISOString() },
        ...current.filter((row) => String(row.id) !== String(result.conversation_id)),
      ].slice(0, 50));
      if (requestedConversation !== String(result.conversation_id)) {
        setSearchParams({ conversation: String(result.conversation_id) }, { replace: true });
      }
    } catch (requestError) {
      if (sequence !== requestSequence.current) return;
      setMessages((current) => current.filter((entry) => entry.id !== pendingId));
      setInput((current) => current || message);
      setError(requestError.message);
    } finally {
      if (sequence === requestSequence.current) setSending(false);
    }
  }

  function startNewConversation() {
    if (conversationId) clearStoredSelection(conversationId);
    setConversationId(null);
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: "assistant",
        content: welcomeMessage,
      },
    ]);
    requestSequence.current += 1;
    setSending(false);
    setSelection(null);
    setSelectedProducts([]);
    setError("");
    setSearchParams({ new: "1" }, { replace: true });
  }

  function toggleOutfit(productId) {
    setSelectedProducts((current) =>
      current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId].slice(-3),
    );
  }

  if (loading)
    return (
      <main className="stylist-page">
        <p className="customer-page-state">Đang mở không gian Stylist...</p>
      </main>
    );

  return (
    <main className="stylist-page stylist-page-expanded">
      <header className="stylist-page-heading">
        <div>
          <p className="eyebrow">
            <Icon name="sparkle" size={15} /> MÂY STYLIST RIÊNG
          </p>
          <h1>
            Chọn điều khiến bạn <em>tự tin.</em>
          </h1>
          <p>
            Trò chuyện với MÂY, chọn món đồ bạn thích và xem thử trên ảnh của
            chính mình.
          </p>
        </div>
        <Link className="stylist-profile-link" to="/tai-khoan">
          <Icon name="user" size={17} /> {customer?.name || "Tài khoản"}
        </Link>
      </header>
      {error && (
        <p className="stylist-error stylist-page-error" role="alert">
          {error}
        </p>
      )}
      <div className="stylist-studio">
        <aside className="stylist-history-panel">
          <div className="stylist-history-heading">
            <div>
              <p className="stylist-step">KHÔNG GIAN RIÊNG</p>
              <h2>Cuộc trò chuyện</h2>
            </div>
            <button
              type="button"
              onClick={startNewConversation}
              aria-label="Tạo cuộc trò chuyện mới"
            >
              <Icon name="plus" size={19} />
            </button>
          </div>
          <button
            type="button"
            className={`stylist-history-new${!conversationId ? " is-active" : ""}`}
            onClick={startNewConversation}
          >
            ＋ Cuộc trò chuyện mới
          </button>
          <nav className="stylist-history-list" aria-label="Lịch sử trò chuyện">
            {conversations.map((conversation) => (
              <button
                type="button"
                key={conversation.id}
                className={`stylist-history-entry${String(conversation.id) === String(conversationId) ? " is-active" : ""}`}
                onClick={() => {
                  if (String(conversationId) === String(conversation.id)) return;
                  requestSequence.current += 1;
                  setSelection(null);
                  setSelectedProducts([]);
                  setSearchParams({ conversation: String(conversation.id) });
                }}
              >
                <strong>{conversation.preview || "Cuộc trò chuyện mới"}</strong>
                <span>{formatDate(conversation.updated_at)}</span>
              </button>
            ))}
            {!conversations.length && (
              <p className="stylist-history-empty">
                Các cuộc trò chuyện của bạn sẽ hiển thị ở đây.
              </p>
            )}
          </nav>
          <div className="stylist-history-footer">
            <span>Đã đăng nhập với tài khoản</span>
            <strong>{customer?.email}</strong>
            <Link to="/tai-khoan">
              Quản lý tài khoản <Icon name="arrow" size={14} />
            </Link>
          </div>
        </aside>

        <section className="stylist-chat-panel stylist-studio-chat">
          <header className="stylist-chat-header">
            <div>
              <p className="stylist-step">MÂY STYLIST · TƯ VẤN RIÊNG</p>
              <h2>
                Xin chào{customer?.name ? `, ${customer.name}` : ""}
                <em>.</em>
              </h2>
              <p>Lịch sử trò chuyện được lưu riêng theo tài khoản của bạn.</p>
            </div>
            <span className="stylist-online-indicator">Stylist AI</span>
          </header>
          <div
            className="stylist-chat-messages stylist-chat-messages-expanded"
            aria-label="Tin nhắn với MÂY Stylist"
          >
            {messages.map((message) => (
              <article
                key={message.id}
                className={`stylist-chat-message is-${message.role}`}
              >
                <span>
                  {message.role === "assistant" ? "MÂY STYLIST" : "BẠN"}
                </span>
                <p>{message.content}</p>
              </article>
            ))}
            {sending && (
              <p className="stylist-chat-thinking" role="status">
                MÂY đang tìm gợi ý phù hợp...
              </p>
            )}
            <div ref={endRef} />
          </div>
          <form className="stylist-chat-form" onSubmit={sendMessage}>
            <label className="stylist-consent">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
              />
              <span>Tôi đồng ý gửi nội dung trò chuyện cho AI để tư vấn.</span>
            </label>
            {Number(customer?.height_cm) > 0 ||
            Number(customer?.weight_kg) > 0 ? (
              <label className="stylist-consent stylist-measurement-consent">
                <input
                  type="checkbox"
                  checked={shareMeasurements}
                  onChange={(event) =>
                    setShareMeasurements(event.target.checked)
                  }
                />
                <span>
                  Cho phép dùng số đo đã lưu trong hồ sơ cho lần tư vấn này (tùy
                  chọn).
                </span>
              </label>
            ) : (
              <p className="stylist-measurement-hint">
                Số đo cơ thể là tùy chọn.{" "}
                <Link to="/tai-khoan">Cập nhật trong hồ sơ</Link>.
              </p>
            )}
            <div className="stylist-chat-compose stylist-chat-compose-expanded">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Kể cho MÂY nghe bạn đang tìm outfit thế nào..."
                rows={3}
                maxLength={2000}
                aria-label="Tin nhắn cho Stylist AI"
              />
              <button
                className="button button-dark"
                type="submit"
                disabled={sending || !input.trim()}
              >
                {sending ? (
                  "Đang gửi..."
                ) : (
                  <>
                    Gửi <Icon name="arrow" size={17} />
                  </>
                )}
              </button>
            </div>
            <p className="stylist-privacy-note">
              MÂY chỉ gợi ý sản phẩm có trong cửa hàng. Không cần chia sẻ thông
              tin cơ thể để được tư vấn.
            </p>
          </form>
        </section>

        <aside className="stylist-inspiration-panel">
          <div className="stylist-inspiration-heading">
            <p className="stylist-step">GỢI Ý CỦA MÂY</p>
            <h2>Sản phẩm gợi ý</h2>
            <p>
              Chọn tối đa ba sản phẩm, rồi thử từng món đồ trên ảnh của bạn.
            </p>
          </div>
          {currentSelection?.criteria.length > 0 && (
            <p className="stylist-match-criteria">Đang tìm · {currentSelection.criteria.join(" · ")}</p>
          )}
          {recommendations?.length > 0 ? (
            <div className="stylist-recommendation-list">
              {recommendations.map((product) => (
                <article
                  className="stylist-recommendation-item"
                  key={product.id}
                >
                  <ProductCard
                    product={product}
                    isFavorite={favorites.includes(product.id)}
                    onToggleFavorite={toggleFavorite}
                    linkState={{
                      returnTo: `${window.location.pathname}${window.location.search}`,
                    }}
                  />
                  {product.alternativeFor?.length > 0 && (
                    <p className="stylist-alternative">Gợi ý gần nhất · Khác tiêu chí {product.alternativeFor.join(", ")}</p>
                  )}
                  <button
                    type="button"
                    className={`stylist-outfit-toggle${selectedProducts.includes(product.id) ? " is-selected" : ""}`}
                    onClick={() => toggleOutfit(product.id)}
                    aria-pressed={selectedProducts.includes(product.id)}
                    aria-label={`${selectedProducts.includes(product.id) ? "Bỏ" : "Thêm"} ${product.name} ${selectedProducts.includes(product.id) ? "khỏi" : "vào"} outfit`}
                  >
                    {selectedProducts.includes(product.id)
                      ? "✓ Đã chọn"
                      : "＋ Chọn"}
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <p className="stylist-recommendation-empty">
              {sending ? "Đang tìm mẫu phù hợp…"
                : currentSelection ? "Chưa có sản phẩm được chọn cho yêu cầu này."
                : "Gửi tin nhắn để xem các sản phẩm phù hợp tại đây."}
            </p>
          )}
          <StylistCreatorLooks creatorLooks={creatorLooks} />
          <VirtualTryOn
            key={outfit.map((product) => product.id).join(":")}
            outfit={outfit}
          />
          <Link className="stylist-browse-link" to="/kham-pha">
            Khám phá toàn bộ cửa hàng <Icon name="arrow" size={15} />
          </Link>
        </aside>
      </div>
    </main>
  );
}
