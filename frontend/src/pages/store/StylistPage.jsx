import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Icon from '../../components/Icon.jsx'
import ProductCard from '../../components/ProductCard.jsx'
import { clearCustomerSession, customerRequest } from '../../utils/customerApi.js'

const welcomeMessage = 'Chào bạn, mình là MÂY Stylist. Hãy kể cho mình dịp bạn cần mặc và phong cách bạn yêu thích nhé.'

function formatDate(value) {
  return new Date(value).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
}

function AvatarPreview({ outfit }) {
  const top = outfit[0]
  const bottom = outfit[1]
  const color = top ? ['#b77860', '#66736a', '#b69b79', '#596271'][top.name.length % 4] : '#b77860'
  const trouserColor = bottom ? ['#5b5c58', '#7a7064', '#555e6d', '#938372'][bottom.name.length % 4] : '#5c5b55'

  return (
    <div className="stylist-avatar-preview">
      <div className="stylist-avatar-stage">
        <span className="stylist-avatar-sun" />
        <svg className="stylist-avatar-figure" viewBox="0 0 220 360" role="img" aria-label="Avatar ảo minh họa outfit">
          <ellipse cx="110" cy="337" rx="66" ry="10" fill="#d9d3c8" />
          <path d="M75 310 66 330l-2 17h36l4-19 6-29 5 29 4 19h36l-2-17-10-20-10-83H84z" fill={trouserColor} />
          <path d="m76 129-27 21-18 83 21 7 23-58 5 49h60l5-49 23 58 21-7-18-83-27-21-19-9H95z" fill={color} />
          <path d="M92 101h36v34c-7 11-28 11-36 0z" fill="#d7a98c" />
          <ellipse cx="110" cy="72" rx="38" ry="47" fill="#e2b89e" />
          <path d="M72 76c-8-43 15-65 42-65 31 0 45 26 35 64-4-20-15-30-31-34-12 12-29 18-46 17z" fill="#332d29" />
          <path d="m77 143 33 31 33-31-10-19-23 13-23-13z" fill="#f3eee6" opacity=".9" />
          <path d="M105 174h10l-2 15h-6z" fill="#d7a98c" opacity=".7" />
        </svg>
        <span className="stylist-avatar-caption">MẪU ẢO · MINH HỌA</span>
      </div>
      <div className="stylist-avatar-outfit">
        <p className="stylist-step">OUTFIT BẠN ĐANG CHỌN</p>
        {outfit.length ? outfit.slice(0, 3).map((product, index) => (
          <div className="stylist-avatar-item" key={product.id}>
            {product.image ? <img src={product.image} alt="" /> : <span className="stylist-avatar-item-placeholder">{index + 1}</span>}
            <span><strong>{product.name}</strong><small>{index === 0 ? 'Điểm nhấn' : 'Phối cùng'}</small></span>
          </div>
        )) : <p className="stylist-avatar-empty">Chọn sản phẩm gợi ý để dựng outfit minh họa.</p>}
      </div>
      <p className="stylist-avatar-disclaimer">Avatar chỉ minh họa cách phối màu và sản phẩm đã chọn, không phải ảnh thử đồ hay cam kết độ vừa vặn.</p>
    </div>
  )
}

export default function StylistPage({ favorites, toggleFavorite }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [customer, setCustomer] = useState(null)
  const [conversations, setConversations] = useState([])
  const [conversationId, setConversationId] = useState(null)
  const [messages, setMessages] = useState([])
  const [recommendations, setRecommendations] = useState([])
  const [selectedProducts, setSelectedProducts] = useState([])
  const [input, setInput] = useState('')
  const [consent, setConsent] = useState(false)
  const [shareMeasurements, setShareMeasurements] = useState(false)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const endRef = useRef(null)
  const navigate = useNavigate()
  const requestedConversation = searchParams.get('conversation')
  const isNewConversation = searchParams.get('new') === '1'
  const outfit = useMemo(
    () => recommendations.filter((product) => selectedProducts.includes(product.id)),
    [recommendations, selectedProducts],
  )

  useEffect(() => {
    let active = true
    if (!localStorage.getItem('may_customer_token')) {
      navigate('/dang-nhap?next=%2Fstylist', { replace: true })
      return () => { active = false }
    }

    Promise.all([
      customerRequest('/api/customer/me'),
      customerRequest('/api/customer/stylist/conversations'),
    ]).then(async ([profile, history]) => {
      if (!active) return
      setCustomer(profile)
      setConversations(history)
      const selected = history.find((conversation) => String(conversation.id) === requestedConversation)
      if (selected) {
        const detail = await customerRequest(`/api/customer/stylist/conversations/${selected.id}`)
        if (!active) return
        setConversationId(selected.id)
        setMessages(detail.messages.map((message, index) => ({
          id: `${message.created_at}-${index}`,
          role: message.role,
          content: message.content,
        })))
      } else if (history.length && !requestedConversation && !isNewConversation) {
        const latest = await customerRequest('/api/customer/stylist/conversations/latest')
        if (!active) return
        setConversationId(latest.conversation_id)
        setMessages(latest.messages.map((message, index) => ({
          id: `${message.created_at}-${index}`,
          role: message.role,
          content: message.content,
        })))
      } else {
        setConversationId(null)
        setMessages([{ id: 'welcome', role: 'assistant', content: welcomeMessage }])
      }
    }).catch((requestError) => {
      if (!active) return
      if (requestError.message.includes('Phiên') || requestError.message.includes('đăng nhập')) {
        clearCustomerSession()
        navigate('/dang-nhap?next=%2Fstylist', { replace: true })
      } else setError(requestError.message)
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [navigate, requestedConversation, isNewConversation])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, sending])

  async function sendMessage(event) {
    event.preventDefault()
    const message = input.trim()
    if (!message || sending) return
    if (!consent) {
      setError('Vui lòng đồng ý gửi nội dung trò chuyện cho AI để tiếp tục.')
      return
    }

    setError('')
    setInput('')
    setSending(true)
    setMessages((current) => [...current, { id: `user-${Date.now()}`, role: 'user', content: message }])
    try {
      const result = await customerRequest('/api/customer/stylist/chat', {
        method: 'POST',
        body: JSON.stringify({
          message,
          conversation_id: conversationId,
          consent,
          preferences: {
            ...(shareMeasurements && customer?.height_cm ? { height_cm: customer.height_cm } : {}),
            ...(shareMeasurements && customer?.weight_kg ? { weight_kg: customer.weight_kg } : {}),
          },
        }),
        signal: AbortSignal.timeout(70000),
      })
      setConversationId(result.conversation_id)
      setMessages((current) => [...current, { id: `assistant-${Date.now()}`, role: 'assistant', content: result.reply }])
      setRecommendations(result.products || [])
      setSelectedProducts([])
      const history = await customerRequest('/api/customer/stylist/conversations')
      setConversations(history)
      setSearchParams({ conversation: String(result.conversation_id) }, { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSending(false)
    }
  }

  function startNewConversation() {
    setConversationId(null)
    setMessages([{ id: `welcome-${Date.now()}`, role: 'assistant', content: welcomeMessage }])
    setRecommendations([])
    setSelectedProducts([])
    setError('')
    setSearchParams({ new: '1' }, { replace: true })
  }

  function toggleOutfit(productId) {
    setSelectedProducts((current) => current.includes(productId)
      ? current.filter((id) => id !== productId)
      : [...current, productId].slice(-3))
  }

  if (loading) return <main className="stylist-page"><p className="customer-page-state">Đang mở không gian Stylist...</p></main>

  return (
    <main className="stylist-page stylist-page-expanded">
      <header className="stylist-page-heading">
        <div><p className="eyebrow"><Icon name="sparkle" size={15} /> MÂY STYLIST RIÊNG</p><h1>Chọn điều khiến bạn <em>tự tin.</em></h1><p>Trò chuyện thoải mái, khám phá gợi ý từ sản phẩm đang có và dựng outfit cùng avatar minh họa.</p></div>
        <Link className="stylist-profile-link" to="/tai-khoan"><Icon name="user" size={17} /> {customer?.name || 'Tài khoản'}</Link>
      </header>
      {error && <p className="stylist-error stylist-page-error" role="alert">{error}</p>}
      <div className="stylist-studio">
        <aside className="stylist-history-panel">
          <div className="stylist-history-heading"><div><p className="stylist-step">KHÔNG GIAN RIÊNG</p><h2>Cuộc trò chuyện</h2></div><button type="button" onClick={startNewConversation} aria-label="Tạo cuộc trò chuyện mới"><Icon name="plus" size={19} /></button></div>
          <button type="button" className={`stylist-history-new${!conversationId ? ' is-active' : ''}`} onClick={startNewConversation}>＋ Cuộc trò chuyện mới</button>
          <nav className="stylist-history-list" aria-label="Lịch sử trò chuyện">
            {conversations.map((conversation) => (
              <button
                type="button"
                key={conversation.id}
                className={`stylist-history-entry${String(conversation.id) === String(conversationId) ? ' is-active' : ''}`}
                onClick={() => setSearchParams({ conversation: String(conversation.id) })}
              >
                <strong>{conversation.preview || 'Cuộc trò chuyện mới'}</strong>
                <span>{formatDate(conversation.updated_at)}</span>
              </button>
            ))}
            {!conversations.length && <p className="stylist-history-empty">Các cuộc trò chuyện của bạn sẽ hiển thị ở đây.</p>}
          </nav>
          <div className="stylist-history-footer"><span>Đã đăng nhập với tài khoản</span><strong>{customer?.email}</strong><Link to="/tai-khoan">Quản lý tài khoản <Icon name="arrow" size={14} /></Link></div>
        </aside>

        <section className="stylist-chat-panel stylist-studio-chat">
          <header className="stylist-chat-header">
            <div><p className="stylist-step">MÂY STYLIST · TƯ VẤN RIÊNG</p><h2>Xin chào{customer?.name ? `, ${customer.name}` : ''}<em>.</em></h2><p>Lịch sử trò chuyện được lưu riêng theo tài khoản của bạn.</p></div>
            <span className="stylist-online-indicator">Stylist AI</span>
          </header>
          <div className="stylist-chat-messages stylist-chat-messages-expanded" aria-label="Tin nhắn với MÂY Stylist">
            {messages.map((message) => (
              <article key={message.id} className={`stylist-chat-message is-${message.role}`}>
                <span>{message.role === 'assistant' ? 'MÂY STYLIST' : 'BẠN'}</span><p>{message.content}</p>
              </article>
            ))}
            {sending && <p className="stylist-chat-thinking" role="status">MÂY đang tìm gợi ý phù hợp...</p>}
            <div ref={endRef} />
          </div>
          <form className="stylist-chat-form" onSubmit={sendMessage}>
            <label className="stylist-consent"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /><span>Tôi đồng ý gửi nội dung trò chuyện cho AI để tư vấn.</span></label>
            {Number(customer?.height_cm) > 0 || Number(customer?.weight_kg) > 0 ? (
              <label className="stylist-consent stylist-measurement-consent"><input type="checkbox" checked={shareMeasurements} onChange={(event) => setShareMeasurements(event.target.checked)} /><span>Cho phép dùng số đo đã lưu trong hồ sơ cho lần tư vấn này (tùy chọn).</span></label>
            ) : <p className="stylist-measurement-hint">Số đo cơ thể là tùy chọn. <Link to="/tai-khoan">Cập nhật trong hồ sơ</Link>.</p>}
            <div className="stylist-chat-compose stylist-chat-compose-expanded">
              <textarea value={input} onChange={(event) => setInput(event.target.value)} placeholder="Kể cho MÂY nghe bạn đang tìm outfit thế nào..." rows={3} maxLength={2000} aria-label="Tin nhắn cho Stylist AI" />
              <button className="button button-dark" type="submit" disabled={sending || !input.trim()}>{sending ? 'Đang gửi...' : <>Gửi <Icon name="arrow" size={17} /></>}</button>
            </div>
            <p className="stylist-privacy-note">MÂY chỉ gợi ý sản phẩm có trong cửa hàng. Không cần chia sẻ thông tin cơ thể để được tư vấn.</p>
          </form>
        </section>

        <aside className="stylist-inspiration-panel">
          <div className="stylist-inspiration-heading"><p className="stylist-step">GỢI Ý CỦA MÂY</p><h2>Outfit của bạn</h2><p>Chọn tối đa ba sản phẩm để thử phối trên avatar minh họa.</p></div>
          <AvatarPreview outfit={outfit} />
          {recommendations.length > 0 ? (
            <div className="stylist-recommendation-list">
              {recommendations.map((product) => (
                <article className="stylist-recommendation-item" key={product.id}>
                  <ProductCard product={product} isFavorite={favorites.includes(product.id)} onToggleFavorite={toggleFavorite} />
                  <button type="button" className={`stylist-outfit-toggle${selectedProducts.includes(product.id) ? ' is-selected' : ''}`} onClick={() => toggleOutfit(product.id)} aria-pressed={selectedProducts.includes(product.id)} aria-label={`${selectedProducts.includes(product.id) ? 'Bỏ' : 'Thêm'} ${product.name} ${selectedProducts.includes(product.id) ? 'khỏi' : 'vào'} outfit`}>
                    {selectedProducts.includes(product.id) ? '✓ Đã chọn' : '＋ Chọn'}
                  </button>
                </article>
              ))}
            </div>
          ) : <p className="stylist-recommendation-empty">Sản phẩm MÂY gợi ý sẽ xuất hiện tại đây sau khi bạn trò chuyện.</p>}
          <Link className="stylist-browse-link" to="/kham-pha">Khám phá toàn bộ cửa hàng <Icon name="arrow" size={15} /></Link>
        </aside>
      </div>
    </main>
  )
}
