export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000'

export async function adminRequest(path, options = {}) {
  const token = localStorage.getItem('may_admin_token')
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })
  const data = await response.json().catch(() => ({}))
  if (response.status === 401) {
    localStorage.removeItem('may_admin_token')
    localStorage.removeItem('may_admin_profile')
    if (window.location.pathname !== '/admin/login') window.location.assign('/admin/login')
  }
  if (!response.ok) throw new Error(data.message || 'Không thể kết nối với máy chủ.')
  return data
}