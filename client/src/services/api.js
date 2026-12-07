import axios from 'axios'
import { useAuthStore } from '../stores/auth'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 8000,
  headers: { 'Content-Type': 'application/json' }
})

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token || localStorage.getItem('swiftshop-token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const url = String(error?.config?.url || '')
    const isAuthAttempt = url.includes('/auth/login') || url.includes('/auth/register')
    if (status === 401 && !isAuthAttempt && useAuthStore.getState().token) {
      useAuthStore.getState().clearSession()
      window.dispatchEvent(new CustomEvent('swiftshop:unauthorized'))
    }
    return Promise.reject(error)
  }
)

export const imageFallback =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='600' viewBox='0 0 600 600'><rect width='600' height='600' fill='%23eef3fa'/><rect x='235' y='215' width='130' height='120' rx='18' fill='%23dbe7f8'/><circle cx='275' cy='255' r='14' fill='%2388aee8'/><path d='M250 315l35-38 26 26 18-18 21 30H250z' fill='%235b8ee2'/><text x='300' y='378' text-anchor='middle' font-family='system-ui,sans-serif' font-size='20' font-weight='700' fill='%235a7190'>SwiftShop</text></svg>"

export const money = (value) =>
  new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0
  }).format(value || 0)

export const getError = (error) =>
  error?.response?.data?.error || 'Không kết nối được máy chủ. Vui lòng thử lại.'

export function isValidPhone(phone) {
  const trimmed = String(phone || '').trim()
  if (!/^[0-9\s().-]{10,16}$/.test(trimmed)) return false
  const digits = trimmed.replace(/\D/g, '')
  return digits.length === 10
}
