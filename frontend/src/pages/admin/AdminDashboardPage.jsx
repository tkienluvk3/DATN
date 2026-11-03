import { useEffect, useState } from 'react'
import Icon from '../../components/Icon.jsx'
import { adminRequest } from '../../utils/adminApi.js'

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 })
const orderLabels = { pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', processing: 'Đang xử lý', shipping: 'Đang giao', completed: 'Hoàn tất', cancelled: 'Đã hủy', returned: 'Đã trả hàng' }

function formatDate(value) {
  return value ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(new Date(value)) : 'Hôm nay'
}

export default function AdminDashboardPage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    adminRequest('/api/admin/dashboard')
      .then((result) => { if (active) setData(result) })
      .catch((requestError) => { if (active) setError(requestError.message) })
    return () => { active = false }
  }, [])

  const sales = data?.sales || []
  const maxRevenue = Math.max(...sales.map((item) => Number(item.revenue)), 1)

  return (
    <main className="admin-products-page admin-dashboard-page">
      <div className="admin-page-heading"><div><p className="admin-eyebrow">TỔNG QUAN <span>/</span> VẬN HÀNH</p><h1>Dashboard</h1><p className="admin-page-subtitle">Tình hình cửa hàng MÂY từ dữ liệu đơn hàng và sản phẩm.</p></div><span className="admin-updated-label">Cập nhật trực tiếp</span></div>
      {error && <div className="admin-alert is-error" role="alert">{error}</div>}
      <section className="admin-stats admin-dashboard-stats" aria-label="Chỉ số cửa hàng">
        <article className="admin-stat admin-stat-total"><span className="admin-stat-icon"><Icon name="package" size={19} /></span><div><strong>{data?.commerce?.products ?? '—'}</strong><span>Sản phẩm · {data?.commerce?.active_products ?? '—'} đang bán</span></div></article>
        <article className="admin-stat admin-stat-active"><span className="admin-stat-icon"><Icon name="bag" size={19} /></span><div><strong>{data?.commerce?.orders_today ?? '—'}</strong><span>Đơn hàng hôm nay</span></div></article>
        <article className="admin-stat admin-stat-revenue"><span className="admin-stat-icon"><Icon name="check" size={19} /></span><div><strong>{data ? currency.format(Number(data.commerce.monthly_revenue)) : '—'}</strong><span>Doanh thu tháng này</span></div></article>
        <article className="admin-stat admin-stat-customers"><span className="admin-stat-icon"><Icon name="user" size={19} /></span><div><strong>{data?.commerce?.customers ?? '—'}</strong><span>Khách hàng</span></div></article>
      </section>

      <div className="admin-dashboard-grid">
        <section className="admin-product-panel admin-sales-panel">
          <div className="admin-panel-heading"><div><h2>Doanh thu 7 ngày</h2><span>Đơn hoàn tất và đang xử lý, loại trừ đơn hủy</span></div></div>
          {sales.length ? <div className="admin-sales-chart" role="img" aria-label="Biểu đồ doanh thu 7 ngày">
            {sales.map((item) => <div className="admin-sales-column" key={item.day} title={`${formatDate(item.day)} · ${currency.format(Number(item.revenue))}`}><span className="admin-sales-value">{Number(item.revenue) ? currency.format(Number(item.revenue)) : '0₫'}</span><div className="admin-sales-track"><i style={{ height: `${Math.max(Number(item.revenue) / maxRevenue * 100, Number(item.revenue) ? 8 : 2)}%` }} /></div><small>{formatDate(item.day)}</small></div>)}
          </div> : <p className="admin-empty-note">Chưa có dữ liệu doanh thu trong 7 ngày gần nhất.</p>}
        </section>

        <section className="admin-product-panel admin-ai-summary">
          <div className="admin-panel-heading"><div><h2>Hệ thống gợi ý</h2><span>Hoạt động trong 30 ngày</span></div><Icon name="sparkle" size={19} /></div>
          <strong>{data?.commerce?.recommendations_30d ?? '—'}</strong><p>Lượt tư vấn được ghi nhận</p>
          <a href="/admin/ai">Cấu hình hệ thống AI <Icon name="arrow" size={14} /></a>
        </section>

        <section className="admin-product-panel admin-dashboard-table-panel">
          <div className="admin-panel-heading"><div><h2>Đơn hàng gần đây</h2><span>6 đơn cập nhật mới nhất</span></div><a href="/admin/reports" className="admin-inline-link">Xem báo cáo <Icon name="arrow" size={13} /></a></div>
          <div className="admin-table-scroll"><table className="admin-product-table admin-compact-table"><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Ngày</th><th>Tổng tiền</th><th>Trạng thái</th></tr></thead><tbody>
            {data?.recentOrders?.length ? data.recentOrders.map((order) => <tr key={order.id}><td><strong>{order.order_code}</strong></td><td>{order.receiver_name}</td><td>{formatDate(order.created_at)}</td><td>{currency.format(Number(order.total_amount))}</td><td><span className="admin-status status-active">{orderLabels[order.order_status] || order.order_status}</span></td></tr>) : <tr><td colSpan="5" className="admin-table-message">Chưa có đơn hàng để hiển thị.</td></tr>}
          </tbody></table></div>
        </section>

        <section className="admin-product-panel admin-low-stock-panel">
          <div className="admin-panel-heading"><div><h2>Cần bổ sung tồn kho</h2><span>Sản phẩm còn tối đa 5 món</span></div></div>
          <div className="admin-low-stock-list">{data?.lowStock?.length ? data.lowStock.map((product) => <div key={product.id}><span>{product.name}</span><strong>{product.stock_quantity}</strong></div>) : <p className="admin-empty-note">Không có sản phẩm sắp hết hàng.</p>}</div>
        </section>
      </div>
    </main>
  )
}