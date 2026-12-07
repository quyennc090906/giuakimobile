import { Router } from 'express'
import { db } from '../database/db.js'
import { createPayment, checkStatus } from '../services/paymentService.js'
import { canAccessOrder } from '../services/orderAccess.js'

const router = Router()

const includeItems = (order) => {
  const paymentRow = db.prepare('SELECT id FROM Payments WHERE order_id=? ORDER BY id DESC LIMIT 1').get(order.id)
  return {
    ...order,
    items: db.prepare('SELECT * FROM OrderItems WHERE order_id=?').all(order.id),
    payment: paymentRow ? checkStatus(paymentRow.id) : null
  }
}

function isValidPhone(phone) {
  const trimmed = String(phone || '').trim()
  if (!/^[0-9\s().-]{10,16}$/.test(trimmed)) return false
  const digits = trimmed.replace(/\D/g, '')
  return digits.length === 10
}

router.get('/', (req, res) => {
  if (!req.user) return res.json([])
  const rows = req.user.role === 'admin'
    ? db.prepare('SELECT * FROM Orders ORDER BY created_at DESC').all()
    : db.prepare('SELECT * FROM Orders WHERE user_id=? ORDER BY created_at DESC').all(req.user.id)
  res.json(rows.map(includeItems))
})

router.get('/:id', (req, res) => {
  const o = db.prepare('SELECT * FROM Orders WHERE id=?').get(req.params.id)
  const access = canAccessOrder(req.user, o)
  if (!access.allowed) return res.status(access.status).json({ error: access.error })
  res.json(includeItems(o))
})

router.post('/', (req, res) => {
  const { id, customer_name, phone, address, note = '', items, payment_method = 'cod' } = req.body || {}
  if (
    typeof customer_name !== 'string' ||
    customer_name.trim().length < 2 ||
    customer_name.trim().length > 120 ||
    !isValidPhone(phone) ||
    typeof address !== 'string' ||
    address.trim().length < 5 ||
    address.trim().length > 500 ||
    (typeof note !== 'string' || note.length > 1000) ||
    !Array.isArray(items) ||
    items.length === 0 ||
    items.length > 100
  ) {
    return res.status(400).json({ error: 'Vui lòng kiểm tra thông tin giao hàng và giỏ hàng.' })
  }
  if (!['cod','bank_transfer'].includes(payment_method)) return res.status(400).json({ error: 'Phương thức thanh toán không hợp lệ.' })

  const findProduct = db.prepare('SELECT id, name, price, image, colors, sizes FROM Products WHERE id=?')
  const findVariant = db.prepare('SELECT id,stock FROM ProductVariants WHERE product_id=? AND color=? AND size=?')
  const hasVariants = db.prepare('SELECT 1 FROM ProductVariants WHERE product_id=? LIMIT 1')
  const normalized = []
  for (const raw of items) {
    const product_id = Number(raw.product_id)
    const quantity = Number(raw.quantity)
    if (!raw || typeof raw !== 'object' || !Number.isInteger(product_id) || product_id < 1 || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      return res.status(400).json({ error: 'Sản phẩm hoặc số lượng trong đơn hàng không hợp lệ.' })
    }
    const dbProduct = findProduct.get(product_id)
    if (!dbProduct) {
      return res.status(400).json({ error: `Sản phẩm #${product_id} không tồn tại trong hệ thống.` })
    }
    const colors = JSON.parse(dbProduct.colors || '[]')
    const sizes = JSON.parse(dbProduct.sizes || '[]')
    const color = typeof raw.color === 'string' ? raw.color.trim() : ''
    const size = typeof raw.size === 'string' ? raw.size.trim() : ''
    if ((colors.length && !colors.some((option) => option.name === color)) || (sizes.length && !sizes.includes(size))) {
      return res.status(400).json({ error: `Vui lòng chọn màu sắc và kích cỡ hợp lệ cho ${dbProduct.name}.` })
    }
    const variant = hasVariants.get(dbProduct.id) ? findVariant.get(dbProduct.id, color, size) : null
    if (hasVariants.get(dbProduct.id) && (!variant || variant.stock < quantity)) return res.status(400).json({ error: `Không đủ tồn kho cho ${dbProduct.name} với lựa chọn này.` })
    normalized.push({
      product_id: dbProduct.id,
      product_name: dbProduct.name,
      image: dbProduct.image || String(raw.image || ''),
      price: Number(dbProduct.price),
      quantity,
      color,
      size,
      variant_id: variant?.id || null
    })
  }

  const actualTotal = normalized.reduce((sum, i) => sum + i.price * i.quantity, 0)
  const cleanId = typeof id === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(id.trim()) ? id.trim() : ''
  const orderId =
    cleanId || `SS${Date.now().toString().slice(-8)}${Math.random().toString(36).slice(2, 5).toUpperCase()}`
  const created_at = new Date().toISOString()

  const insertOrder = db.prepare(
    'INSERT INTO Orders (id,customer_name,phone,address,note,total,status,created_at,user_id) VALUES (?,?,?,?,?,?,?,?,?)'
  )
  const insertItem = db.prepare(
    'INSERT INTO OrderItems (order_id,product_id,product_name,image,price,quantity,color,size) VALUES (?,?,?,?,?,?,?,?)'
  )

  try {
    const existing = db.prepare('SELECT * FROM Orders WHERE id=?').get(orderId)
    if (existing) {
      if ((existing.user_id || null) !== (req.user?.id || null)) return res.status(409).json({ error: 'Mã đơn này đã được sử dụng.' })
      if (!db.prepare('SELECT id FROM Payments WHERE order_id=?').get(orderId)) createPayment(existing, payment_method)
      return res.status(200).json(includeItems(existing))
    }

    db.exec('BEGIN IMMEDIATE')
    try {
      insertOrder.run(
        orderId,
        customer_name.trim(),
        String(phone).trim(),
        address.trim(),
        String(note || '').trim(),
        actualTotal,
        'Chờ xác nhận',
        created_at,
        req.user?.id || null
      )
      for (const i of normalized) {
        insertItem.run(orderId, i.product_id, i.product_name, i.image, i.price, i.quantity, i.color, i.size)
        if (i.variant_id) {
          const changed = db.prepare('UPDATE ProductVariants SET stock=stock-? WHERE id=? AND stock>=?').run(i.quantity, i.variant_id, i.quantity)
          if (!changed.changes) throw new Error('Tồn kho vừa thay đổi, vui lòng thử lại.')
        }
      }
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }

    const created = db.prepare('SELECT * FROM Orders WHERE id=?').get(orderId)
    createPayment(created, payment_method)
    res.status(201).json(includeItems(created))
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: 'Không thể lưu đơn hàng.' })
  }
})

router.patch('/:id/cancel', (req, res) => {
  const order = db.prepare('SELECT * FROM Orders WHERE id=?').get(req.params.id)
  if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' })
  if (order.user_id != null && (!req.user || (req.user.id !== order.user_id && req.user.role !== 'admin'))) {
    return res.status(req.user ? 403 : 401).json({ error: 'Bạn không có quyền hủy đơn hàng này.' })
  }
  if (order.status === 'Đã hủy') return res.json(includeItems(order))
  if (order.status !== 'Chờ xác nhận') {
    return res.status(400).json({ error: 'Chỉ có thể hủy đơn hàng đang chờ xác nhận.' })
  }
  db.exec('BEGIN IMMEDIATE')
  try {
    db.prepare('UPDATE Orders SET status=? WHERE id=?').run('Đã hủy', order.id)
    db.prepare("UPDATE Payments SET status='failed' WHERE order_id=? AND status='pending'").run(order.id)
    const items = db.prepare('SELECT product_id,color,size,quantity FROM OrderItems WHERE order_id=?').all(order.id)
    for (const item of items) db.prepare('UPDATE ProductVariants SET stock=stock+? WHERE product_id=? AND color=? AND size=?').run(item.quantity,item.product_id,item.color,item.size)
    db.exec('COMMIT')
  } catch (error) { db.exec('ROLLBACK'); throw error }
  res.json(includeItems(db.prepare('SELECT * FROM Orders WHERE id=?').get(order.id)))
})

export default router
