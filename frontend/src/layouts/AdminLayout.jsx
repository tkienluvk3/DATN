import { Link, Navigate, Outlet, useNavigate } from 'react-router-dom'
import AdminSidebar from '../components/admin/AdminSidebar.jsx'

export default function AdminLayout() {
	const navigate = useNavigate()
	const token = localStorage.getItem('may_admin_token')
	let admin = {}
	try {
		admin = JSON.parse(localStorage.getItem('may_admin_profile') || '{}')
	} catch {
		localStorage.removeItem('may_admin_profile')
	}

	if (!token) return <Navigate to="/admin/login" replace />

	function logout() {
		localStorage.removeItem('may_admin_token')
		localStorage.removeItem('may_admin_profile')
		navigate('/admin/login', { replace: true })
	}

	return (
		<div className="admin-shell">
			<AdminSidebar />
			<div className="admin-main">
				<header className="admin-topbar">
					<span>KHU VỰC QUẢN TRỊ · {admin.name || 'ADMIN'}</span>
					<div className="admin-topbar-actions"><Link to="/" className="admin-store-link">Xem cửa hàng <span aria-hidden="true">↗</span></Link><button className="admin-logout-button" type="button" onClick={logout}>Đăng xuất</button></div>
				</header>
				<Outlet />
			</div>
		</div>
	)
}
