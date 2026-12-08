import { NavLink } from 'react-router-dom'
import Icon from '../Icon.jsx'

export default function AdminSidebar() {
	const navigation = [
		{ to: '/admin', label: 'Dashboard', icon: 'filter', end: true },
		{ to: '/admin/products', label: 'Sản phẩm', icon: 'package' },
		{ to: '/admin/categories', label: 'Danh mục', icon: 'package' },
		{ to: '/admin/styles', label: 'Phong cách', icon: 'sparkle' },
		{ to: '/admin/creators', label: 'Creator Stylist', icon: 'user' },
		{ to: '/admin/users', label: 'Người dùng', icon: 'user' },
		{ to: '/admin/ai', label: 'Gợi ý AI', icon: 'sparkle' },
		{ to: '/admin/affiliates', label: 'Affiliate', icon: 'heart' },
		{ to: '/admin/reports', label: 'Báo cáo', icon: 'check' },
		{ to: '/admin/settings', label: 'Thiết lập', icon: 'edit' },
	]

	return (
		<aside className="admin-sidebar">
			<a className="admin-brand" href="/" aria-label="Mây, về cửa hàng">
				<span className="admin-brand-mark">M</span>
				<span><strong>MÂY</strong><small>QUẢN TRỊ CỬA HÀNG</small></span>
			</a>
			<div className="admin-user-chip"><span className="admin-user-avatar">A</span><span><strong>Quản trị viên</strong><small>Đang hoạt động</small></span><i /></div>
			<p className="admin-nav-label">VẬN HÀNH CỬA HÀNG</p>
			<nav className="admin-nav" aria-label="Điều hướng quản trị">
				{navigation.map((item) => <NavLink key={item.to} to={item.to} end={item.end} title={item.label} aria-label={item.label} className={({ isActive }) => isActive ? 'admin-nav-link active' : 'admin-nav-link'}><Icon name={item.icon} size={17} /><span>{item.label}</span></NavLink>)}
			</nav>
			<div className="admin-sidebar-bottom">
				<span className="admin-sidebar-note">Cửa hàng thời trang MÂY</span>
				<a href="/" className="admin-back-link"><Icon name="arrow" size={16} /> Trở về cửa hàng</a>
			</div>
		</aside>
	)
}
