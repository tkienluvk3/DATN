import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from './Icon.jsx'
import StylistCreatorLooks from './StylistCreatorLooks.jsx'
import { API_URL } from '../utils/adminApi.js'

export default function StylistWidget() {
  const [open, setOpen] = useState(false)
  const [consent, setConsent] = useState(false)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [messages, setMessages] = useState([])
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, loading])

  async function sendMessage(event) {
    event.preventDefault()
    const message = input.trim()
    if (!message || loading) return
    if (!consent) {
      setError('Vui lòng đồng ý gửi tin nhắn cho AI để được tư vấn.')
      return
    }

    setError('')
    setInput('')
    const pendingId = `user-${Date.now()}`
    setMessages((current) => [...current, { id: pendingId, role: 'user', text: message }])
    setLoading(true)
    try {
      const response = await fetch(`${API_URL}/api/customer/stylist/guest-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          consent,
          history: messages.slice(-8).map((entry) => ({ role: entry.role, content: entry.text })),
        }),
        signal: AbortSignal.timeout(50000),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.message || 'Không thể kết nối với MÂY Stylist.')
      setMessages((current) => [
        ...current,
        { id: `assistant-${Date.now()}`, role: 'assistant', text: result.reply, products: result.products || [], creatorLooks: result.creatorLooks },
      ])
    } catch (requestError) {
      setMessages((current) => current.filter((entry) => entry.id !== pendingId))
      setInput((current) => current || message)
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <aside className={`stylist-widget${open ? ' is-open' : ''}`}>
      {open && (
        <section className="stylist-widget-panel" aria-label="Chat nhanh với MÂY">
          <header className="stylist-widget-header">
            <span className="stylist-widget-avatar"><Icon name="sparkle" size={18} /></span>
            <div><strong>MÂY Stylist</strong><small>Trợ lý phong cách của bạn</small></div>
            <button type="button" aria-label="Đóng chatbot" onClick={() => setOpen(false)}><Icon name="close" size={18} /></button>
          </header>
          <div className="stylist-widget-messages" aria-live="polite">
            {!messages.length && (
              <article className="stylist-widget-message is-assistant">
                Chào bạn! Bạn đang tìm outfit cho dịp nào? Mình có thể gợi ý nhanh từ sản phẩm đang bán tại MÂY.
              </article>
            )}
            {messages.map((message) => (
              <article className={`stylist-widget-message is-${message.role}`} key={message.id}>
                {message.text}
                {message.products?.length > 0 && (
                  <div className="stylist-widget-products">
                    {message.products.map((product) => (
                      <Link to={`/san-pham/${product.id}`} key={product.id} onClick={() => setOpen(false)}>
                        {product.image && <img src={product.image} alt="" />}
                        <span>
                          <strong>{product.name}</strong>
                          <small>{[product.garment || product.category, product.audience, ...(product.styles || [])].filter(Boolean).join(' · ')}</small>
                          {product.alternativeFor?.length > 0 && <small>Gợi ý gần nhất · Khác tiêu chí {product.alternativeFor.join(', ')}</small>}
                          <small>{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(product.price)}</small>
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
                <StylistCreatorLooks creatorLooks={message.creatorLooks} />
              </article>
            ))}
            {loading && <p className="stylist-widget-thinking" role="status">MÂY đang tìm gợi ý phù hợp...</p>}
            <div ref={endRef} />
          </div>
          <form className="stylist-widget-form" onSubmit={sendMessage}>
            {error && <p className="stylist-widget-error" role="alert">{error}</p>}
            <label className="stylist-widget-consent">
              <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
              <span>Đồng ý gửi tin nhắn cho AI; nội dung chat nhanh không được lưu vào tài khoản.</span>
            </label>
            <div className="stylist-widget-compose">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Bạn muốn tìm trang phục nào?"
                aria-label="Tin nhắn cho MÂY Stylist"
                maxLength={500}
                rows={2}
              />
              <button type="submit" disabled={loading || !input.trim()} aria-label="Gửi tin nhắn"><Icon name="arrow" size={18} /></button>
            </div>
            <Link to="/stylist" className="stylist-widget-full-link" onClick={() => setOpen(false)}>Mở không gian Stylist đầy đủ <Icon name="arrow" size={14} /></Link>
          </form>
        </section>
      )}
      <button
        className="stylist-widget-trigger"
        type="button"
        aria-expanded={open}
        aria-label={open ? 'Đóng MÂY Stylist' : 'Mở MÂY Stylist'}
        onClick={() => setOpen((current) => !current)}
      >
        {open ? <Icon name="close" size={22} /> : <><Icon name="sparkle" size={19} /><span>Hỏi MÂY</span></>}
      </button>
    </aside>
  )
}
