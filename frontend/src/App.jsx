import { useRef, useState } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import AdminLayout from './layouts/AdminLayout.jsx'
import StoreLayout from './layouts/StoreLayout.jsx'
import AdminDashboardPage from './pages/admin/AdminDashboardPage.jsx'
import AdminLoginPage from './pages/admin/AdminLoginPage.jsx'
import AdminOperationsPage from './pages/admin/AdminOperationsPage.jsx'
import ProductsAdminPage from './pages/admin/ProductsAdminPage.jsx'
import StylistCreatorsAdminPage from './pages/admin/StylistCreatorsAdminPage.jsx'
import HomePage from './pages/store/HomePage.jsx'
import CustomerAccountPage from './pages/store/CustomerAccountPage.jsx'
import CustomerLoginPage from './pages/store/CustomerLoginPage.jsx'
import ProductPage from './pages/store/ProductPage.jsx'
import ShopPage from './pages/store/ShopPage.jsx'
import StylistPage from './pages/store/StylistPage.jsx'
import WishlistPage from './pages/store/WishlistPage.jsx'
import './App.css'
import './pages.css'
import './pages/admin/admin.css'

function AppContent() {
  const [favorites, setFavorites] = useState([])
  const [notice, setNotice] = useState('')
  const noticeTimer = useRef(null)

  function notify(message) {
    setNotice(message)
    window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(''), 2800)
  }

  function toggleFavorite(productId) {
    const alreadySaved = favorites.includes(productId)
    notify(alreadySaved ? 'Đã xóa khỏi danh sách yêu thích.' : 'Đã lưu vào danh sách yêu thích.')
    setFavorites((current) => {
      return alreadySaved
        ? current.filter((id) => id !== productId)
        : [...current, productId]
    })
  }

  return (
    <>
      <Routes>
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/dang-nhap" element={<CustomerLoginPage />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="products" element={<ProductsAdminPage />} />
          <Route path="creators" element={<StylistCreatorsAdminPage />} />
          <Route path="categories" element={<AdminOperationsPage section="categories" />} />
          <Route path="styles" element={<AdminOperationsPage section="styles" />} />
          <Route path="users" element={<AdminOperationsPage section="users" />} />
          <Route path="ai" element={<AdminOperationsPage section="ai" />} />
          <Route path="affiliates" element={<AdminOperationsPage section="affiliates" />} />
          <Route path="reports" element={<AdminOperationsPage section="reports" />} />
          <Route path="settings" element={<AdminOperationsPage section="settings" />} />
        </Route>
        <Route path="/" element={<StoreLayout favoritesCount={favorites.length} notify={notify} />}>
          <Route index element={<HomePage favorites={favorites} toggleFavorite={toggleFavorite} notify={notify} />} />
          <Route path="kham-pha" element={<ShopPage favorites={favorites} toggleFavorite={toggleFavorite} notify={notify} />} />
          <Route path="stylist" element={<StylistPage favorites={favorites} toggleFavorite={toggleFavorite} notify={notify} />} />
          <Route path="tai-khoan" element={<CustomerAccountPage />} />
          <Route path="san-pham/:productId" element={<ProductPage favorites={favorites} toggleFavorite={toggleFavorite} notify={notify} />} />
          <Route path="yeu-thich" element={<WishlistPage favorites={favorites} toggleFavorite={toggleFavorite} notify={notify} />} />
          <Route path="*" element={<main className="container page-not-found"><p className="eyebrow">404 · KHÔNG TÌM THẤY</p><h1>Trang này đang đi tìm outfit của mình.</h1><Link className="button button-dark" to="/">Về trang chủ</Link></main>} />
        </Route>
      </Routes>
      {notice && <div className="toast storefront-toast" role="status">{notice}</div>}
    </>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  )
}

export default App
