import { db } from '../database/db.js'
import { makeVietQr } from './vietqr.js'

export function createPayment(order, method = 'cod') {
  const paid = db.prepare("SELECT * FROM Payments WHERE order_id=? AND status='paid' ORDER BY id DESC LIMIT 1").get(order.id)
  if (paid) return attachDetails(paid)
  const existing = db.prepare("SELECT * FROM Payments WHERE order_id=? AND method=? AND status='pending' ORDER BY id DESC LIMIT 1").get(order.id, method)
  if (existing) {
    const checked = checkStatus(existing.id)
    if (checked?.status === 'pending') return checked
  }
  const created = new Date().toISOString()
  const qr = method === 'bank_transfer' ? makeVietQr({ amount: order.total, orderId: order.id }) : null
  const expires = qr?.expires_at || null
  const result = db.prepare('INSERT INTO Payments(order_id,method,amount,status,expires_at,created_at) VALUES(?,?,?,?,?,?)').run(order.id, method, order.total, 'pending', expires, created)
  return attachDetails(db.prepare('SELECT * FROM Payments WHERE id=?').get(result.lastInsertRowid))
}

function attachDetails(payment) {
  if (!payment) return null
  const order = db.prepare('SELECT id,total FROM Orders WHERE id=?').get(payment.order_id)
  if (!order) return { ...payment, qr: null }
  const qr = payment.method === 'bank_transfer' && payment.status === 'pending' ? makeVietQr({ amount: order.total, orderId: order.id }) : null
  if (qr) qr.expires_at = payment.expires_at
  return { ...payment, qr }
}

export function checkStatus(id) {
  let payment = db.prepare('SELECT * FROM Payments WHERE id=?').get(Number(id))
  if (!payment) return null
  if (payment.status === 'pending' && payment.expires_at && Date.now() >= Date.parse(payment.expires_at)) {
    db.prepare("UPDATE Payments SET status='expired' WHERE id=? AND status='pending'").run(payment.id)
    payment = db.prepare('SELECT * FROM Payments WHERE id=?').get(payment.id)
  }
  return attachDetails(payment)
}

export function confirm(id) {
  const payment = checkStatus(id)
  if (!payment) return { error: 'Không tìm thấy giao dịch.' }
  const order = db.prepare('SELECT id,status FROM Orders WHERE id=?').get(payment.order_id)
  if (!order || order.status === 'Đã hủy') return { error: 'Đơn hàng đã hủy hoặc không tồn tại.' }
  if (payment.status === 'paid') return payment
  if (payment.status === 'expired') return { error: 'Giao dịch đã hết hạn.' }
  if (payment.status === 'failed') return { error: 'Giao dịch đã thất bại.' }
  db.prepare("UPDATE Payments SET status='paid',paid_at=? WHERE id=? AND status='pending'").run(new Date().toISOString(), payment.id)
  return checkStatus(payment.id)
}
