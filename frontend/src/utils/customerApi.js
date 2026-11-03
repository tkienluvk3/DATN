import { API_URL } from './adminApi.js'

export async function customerRequest(path, options = {}) {
  const token = localStorage.getItem('may_customer_token')
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || 'Không thể kết nối với máy chủ.')
  return data
}

export function clearCustomerSession() {
  localStorage.removeItem('may_customer_token')
  localStorage.removeItem('may_customer_profile')
}
