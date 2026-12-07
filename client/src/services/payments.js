import { api } from './api'

export function getPaymentMethodLabel(method) {
  return method === 'bank_transfer' ? 'Chuyển khoản QR' : 'Thanh toán khi nhận hàng (COD)'
}

export function getPaymentStatusMeta(status) {
  switch (status) {
    case 'paid':
      return { label: 'Đã thanh toán', className: 'payment-badge paid' }
    case 'expired':
      return { label: 'Hết hạn', className: 'payment-badge expired' }
    case 'failed':
      return { label: 'Thất bại', className: 'payment-badge failed' }
    default:
      return { label: 'Chờ thanh toán', className: 'payment-badge pending' }
  }
}

export async function createOrGetPayment(orderId, method = 'bank_transfer') {
  const { data } = await api.post('/payments', { order_id: orderId, method })
  return data
}

export async function getPaymentStatus(paymentId) {
  const { data } = await api.get(`/payments/${encodeURIComponent(paymentId)}`)
  return data
}

export async function getOrderPayment(orderId) {
  const { data } = await api.get(`/payments/order/${encodeURIComponent(orderId)}`)
  return data
}

export async function simulatePayment(paymentId) {
  const { data } = await api.post(`/payments/${encodeURIComponent(paymentId)}/simulate`)
  return data
}
