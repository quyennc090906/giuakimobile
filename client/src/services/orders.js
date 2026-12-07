import { api } from './api'

const KEY = 'swiftshop-order-history'

const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}

const save = (orders) => localStorage.setItem(KEY, JSON.stringify(orders))

const orderCode = () =>
  `SS${Date.now().toString().slice(-8)}${Math.random().toString(36).slice(2, 5).toUpperCase()}`

export const createOrderPayload = (form, items, total) => ({
  id: orderCode(),
  customer_name: form.customer_name.trim(),
  phone: form.phone.trim(),
  address: form.address.trim(),
  note: (form.note || '').trim(),
  total,
  items: items.map((i) => ({
    product_id: i.product_id,
    product_name: i.name,
    image: i.image,
    price: i.price,
    quantity: i.quantity,
    color: i.color,
    size: i.size
  }))
})

export async function placeOrder(payload) {
  const local = {
    ...payload,
    status: 'Đang chờ đồng bộ',
    created_at: new Date().toISOString(),
    sync_pending: true
  }
  try {
    const { data } = await api.post('/orders', payload)
    save([data, ...read().filter((o) => o.id !== data.id)])
    return { ...data, offline: false }
  } catch (error) {
    const status = error?.response?.status
    if (payload.payment_method && payload.payment_method !== 'cod') throw error
    if (status && status >= 400 && status < 500) {
      throw error
    }
    save([local, ...read().filter((o) => o.id !== local.id)])
    return { ...local, offline: true }
  }
}

export async function getOrderHistory() {
  const cached = read()
  try {
    const { data } = await api.get('/orders')
    const ids = new Set(data.map((o) => o.id))
    const merged = [...data, ...cached.filter((o) => !ids.has(o.id))].sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at)
    )
    save(merged)
    return { orders: merged, offline: false }
  } catch {
    return { orders: cached, offline: true }
  }
}

let activeSync = null

export async function syncPendingOrders() {
  if (activeSync) return activeSync
  activeSync = (async () => {
    const pending = read().filter((o) => o.sync_pending)
    let syncedCount = 0
    for (const order of pending) {
      try {
        const payload = {
          id: order.id,
          customer_name: order.customer_name,
          phone: order.phone,
          address: order.address,
          note: order.note || '',
          total: order.total,
          payment_method: order.payment_method || 'cod',
          items: (order.items || []).map((i) => ({
            product_id: i.product_id,
            product_name: i.product_name || i.name,
            image: i.image,
            price: i.price,
            quantity: i.quantity,
            color: i.color,
            size: i.size
          }))
        }
        const { data } = await api.post('/orders', payload)
        save([data, ...read().filter((o) => o.id !== data.id)])
        syncedCount += 1
      } catch (error) {
        const status = error?.response?.status
        if (status && status >= 400 && status < 500) {
          // Drop permanently invalid offline item from sync queue so it doesn't block subsequent orders
          save(read().map((o) => (o.id === order.id ? { ...o, sync_pending: false, status: 'Không hợp lệ' } : o)))
          continue
        }
        break
      }
    }
    const remainingCount = read().filter((o) => o.sync_pending).length
    if (syncedCount > 0 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('swiftshop:orders-synced', { detail: { syncedCount } }))
    }
    return { syncedCount, remainingCount }
  })().finally(() => {
    activeSync = null
  })
  return activeSync
}

export async function cancelOrder(id) {
  const local = read().find((o) => o.id === id)
  if (local?.sync_pending) {
    const updated = { ...local, status: 'Đã hủy', sync_pending: false }
    save(read().map((o) => (o.id === id ? updated : o)))
    return updated
  }
  const { data } = await api.patch(`/orders/${encodeURIComponent(id)}/cancel`)
  save([data, ...read().filter((o) => o.id !== data.id)])
  return data
}

export function getCachedOrders() {
  return read()
}

export function updateCachedOrderPayment(orderId, payment) {
  const orders = read()
  const updated = orders.map((o) => (o.id === orderId ? { ...o, payment } : o))
  save(updated)
}
