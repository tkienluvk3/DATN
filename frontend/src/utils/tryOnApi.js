import { API_URL } from './adminApi.js'

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}/api/try-on${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || 'Không thể kết nối với máy chủ.')
  return data
}

export function createTryOn(input, signal) {
  return request('', {
    method: 'POST',
    body: JSON.stringify(input),
    signal,
  })
}

export function getTryOnStatus(id, signal) {
  return request(`/${encodeURIComponent(id)}`, { signal })
}
