import { Router } from 'express'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { db } from '../database/db.js'
import { checkStatus, confirm, createPayment } from '../services/paymentService.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()
const mayRead = (req, res, orderId) => {
  const order = db.prepare('SELECT * FROM Orders WHERE id=?').get(orderId)
  if (!order) { res.status(404).json({ error: 'Không tìm thấy đơn hàng.' }); return null }
  if (order.user_id && req.user?.id !== order.user_id && req.user?.role !== 'admin') { res.status(404).json({ error: 'Không tìm thấy giao dịch.' }); return null }
  return order
}

router.post('/', (req, res) => {
  const { order_id, method = 'bank_transfer' } = req.body || {}
  if (typeof order_id !== 'string' || !order_id.trim()) return res.status(400).json({ error: 'Thiếu mã đơn hàng.' })
  if (!['cod', 'bank_transfer'].includes(method)) return res.status(400).json({ error: 'Phương thức thanh toán không hợp lệ.' })
  const order = mayRead(req, res, order_id.trim())
  if (!order) return
  if (order.status === 'Đã hủy') return res.status(400).json({ error: 'Không thể tạo thanh toán cho đơn hàng đã hủy.' })
  const payment = createPayment(order, method)
  res.status(201).json(payment)
})

router.get('/order/:orderId', (req, res) => {
  if (!mayRead(req,res,req.params.orderId)) return
  const payment = db.prepare('SELECT id FROM Payments WHERE order_id=? ORDER BY id DESC LIMIT 1').get(req.params.orderId)
  if (!payment) return res.status(404).json({ error: 'Đơn chưa có thông tin thanh toán.' })
  res.json(checkStatus(payment.id))
})

router.get('/:id', (req, res) => {
  const payment = db.prepare('SELECT * FROM Payments WHERE id=?').get(Number(req.params.id))
  if (!payment) return res.status(404).json({ error: 'Không tìm thấy giao dịch.' })
  if (!mayRead(req,res,payment.order_id)) return
  res.json(checkStatus(payment.id))
})

router.post('/:id/simulate', (req, res) => {
  if (process.env.NODE_ENV !== 'development') return res.status(404).json({ error: 'Không tìm thấy endpoint.' })
  const payment = db.prepare('SELECT * FROM Payments WHERE id=?').get(Number(req.params.id))
  if (!payment) return res.status(404).json({ error: 'Không tìm thấy giao dịch.' })
  if (!mayRead(req,res,payment.order_id)) return
  const result = confirm(payment.id)
  if (result.error) return res.status(400).json({ error: result.error })
  res.json(result)
})

router.post('/webhook', (req, res) => {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET || process.env.JWT_SECRET || 'swiftshop-dev-webhook-secret'
  const provided = String(req.headers['x-payment-signature'] || '')
  const expected = createHmac('sha256',secret).update(JSON.stringify(req.body || {})).digest('hex')
  if (!/^[a-f0-9]{64}$/i.test(provided) || !timingSafeEqual(Buffer.from(provided,'hex'),Buffer.from(expected,'hex'))) return res.status(401).json({ error: 'Chữ ký webhook không hợp lệ.' })
  const { payment_id, order_id, status, amount } = req.body || {}
  if (!['paid','failed'].includes(status)) return res.status(400).json({ error: 'Trạng thái webhook không hợp lệ.' })
  let payment = payment_id != null
    ? db.prepare('SELECT * FROM Payments WHERE id=?').get(Number(payment_id))
    : (typeof order_id === 'string' && order_id.trim()
      ? db.prepare('SELECT * FROM Payments WHERE order_id=? ORDER BY id DESC LIMIT 1').get(order_id.trim())
      : null)
  if (!payment) return res.status(404).json({ error: 'Không tìm thấy giao dịch.' })
  if (amount !== undefined && Number(amount) !== Number(payment.amount)) {
    return res.status(400).json({ error: 'Số tiền webhook không khớp giao dịch.' })
  }
  if (status === 'paid') {
    const result = confirm(payment.id)
    if (result.error) return res.status(400).json({ error: result.error })
    return res.json({ ok: true, payment: result })
  }
  db.prepare("UPDATE Payments SET status='failed' WHERE id=? AND status='pending'").run(payment.id)
  res.json({ ok: true, payment: checkStatus(payment.id) })
})

router.post('/:id/confirm', requireAuth, requireRole('admin'), (req, res) => {
  const result = confirm(req.params.id)
  if (result.error) return res.status(400).json({ error: result.error })
  res.json(result)
})

export default router
