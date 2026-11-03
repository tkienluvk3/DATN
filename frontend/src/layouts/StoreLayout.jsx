import { Outlet, useLocation } from 'react-router-dom'
import Footer from '../components/Footer.jsx'
import Header from '../components/Header.jsx'
import StylistWidget from '../components/StylistWidget.jsx'

export default function StoreLayout({ favoritesCount, notify }) {
	const { pathname } = useLocation()
	const showStylistWidget = !['/stylist', '/tai-khoan', '/dang-nhap'].includes(pathname)
	return (
		<div className="storefront">
			<Header favoritesCount={favoritesCount} notify={notify} />
			<Outlet />
			<Footer />
			{showStylistWidget && <StylistWidget />}
		</div>
	)
}
