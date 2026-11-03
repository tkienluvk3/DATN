import { useEffect, useState } from 'react'
import { API_URL } from '../utils/adminApi.js'

export default function useProducts() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadProducts() {
      try {
        const response = await fetch(`${API_URL}/api/products`)
        const data = await response.json()
        if (!response.ok) {
          throw new Error(data.message || 'Không thể tải sản phẩm.')
        }
        if (!Array.isArray(data)) {
          throw new Error('Dữ liệu sản phẩm từ máy chủ không hợp lệ.')
        }
        if (active) setProducts(data)
      } catch (requestError) {
        if (active) setError(requestError.message || 'Không thể kết nối với máy chủ.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadProducts()
    return () => { active = false }
  }, [])

  return { products, loading, error }
}
