import { Router } from 'express'
import { db, parseProduct } from '../database/db.js'

const router = Router()

// Legacy seller-ID endpoints are read-only. Seller mutations now go through
// /api/shops and /api/seller, which resolve the shop from the signed-in owner.
router.post('/', (_req, res) => res.status(410).json({ error: 'Luồng đăng ký cũ đã đóng. Hãy tạo gian hàng qua /api/shops.' }))
router.post('/:id/products', (_req, res) => res.status(410).json({ error: 'Hãy quản lý sản phẩm tại kênh người bán.' }))
router.delete('/:id/products/:productId', (_req, res) => res.status(410).json({ error: 'Hãy quản lý sản phẩm tại kênh người bán.' }))

const COLOR_HEX_MAP = {
  'Trắng': '#e9e9e4',
  'Đen': '#292929',
  'Xanh': '#57947a',
  'Xanh lá': '#70a87e',
  'Xanh navy': '#263b59',
  'Xanh nhạt': '#adcad8',
  'Be': '#c7b397',
  'Kem': '#e2d6bf',
  'Hồng': '#d883a0',
  'Nâu': '#795a44',
  'Đỏ': '#ca574d',
  'Xám': '#777a7b'
}

const DEFAULT_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=85'

function isValidPhone(phone) {
  const trimmed = String(phone || '').trim()
  if (!/^\+?[0-9\s().-]{9,16}$/.test(trimmed)) return false
  const digits = trimmed.replace(/\D/g, '')
  return digits.length >= 9 && digits.length <= 15
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim())
}

function getSellerProducts(sellerId) {
  return db
    .prepare(
      'SELECT p.*, c.name AS category_name, s.shop_name AS seller_name FROM Products p JOIN Categories c ON c.id=p.category_id LEFT JOIN Sellers s ON s.id=p.seller_id WHERE p.seller_id=? ORDER BY p.id DESC'
    )
    .all(sellerId)
    .map(parseProduct)
}

function generateBarcode() {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = `893${Date.now().toString().slice(-6)}${Math.floor(100 + Math.random() * 900)}`
    const exists = db.prepare('SELECT id FROM Products WHERE barcode=?').get(code)
    if (!exists) return code
  }
  return `893${Date.now()}`
}

router.get('/', (req, res) => {
  const lookup = String(req.query.lookup || '').trim()
  if (lookup) {
    const seller = db
      .prepare(
        'SELECT s.*, c.name AS category_name FROM Sellers s LEFT JOIN Categories c ON c.id=s.category_id WHERE s.phone=? OR LOWER(s.email)=LOWER(?)'
      )
      .get(lookup, lookup)
    if (!seller) {
      return res.status(404).json({ error: 'Chưa tìm thấy gian hàng với số điện thoại hoặc email này.' })
    }
    return res.json({ ...seller, products: getSellerProducts(seller.id) })
  }

  const rows = db
    .prepare(
      `SELECT s.id, s.shop_name, s.category_id, c.name AS category_name, s.description, s.status, s.created_at,
        (SELECT COUNT(*) FROM Products p WHERE p.seller_id = s.id) AS product_count
       FROM Sellers s LEFT JOIN Categories c ON c.id=s.category_id ORDER BY s.id DESC`
    )
    .all()
  res.json(rows)
})

router.get('/:id', (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id < 1) {
    return res.status(404).json({ error: 'Không tìm thấy gian hàng.' })
  }
  const seller = db
    .prepare(
      'SELECT s.*, c.name AS category_name FROM Sellers s LEFT JOIN Categories c ON c.id=s.category_id WHERE s.id=?'
    )
    .get(id)
  if (!seller) return res.status(404).json({ error: 'Không tìm thấy gian hàng.' })
  res.json({ ...seller, products: getSellerProducts(seller.id) })
})

router.post('/', (req, res) => {
  const {
    shop_name,
    owner_name,
    phone,
    email,
    address,
    category_id = 1,
    description = ''
  } = req.body || {}

  if (!shop_name?.trim() || shop_name.trim().length < 2) {
    return res.status(400).json({ error: 'Tên gian hàng cần có ít nhất 2 ký tự.' })
  }
  if (!owner_name?.trim() || owner_name.trim().length < 2) {
    return res.status(400).json({ error: 'Vui lòng nhập họ tên chủ gian hàng.' })
  }
  if (!isValidPhone(phone)) {
    return res.status(400).json({ error: 'Số điện thoại cần có 9–15 chữ số hợp lệ.' })
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Email liên hệ chưa đúng định dạng.' })
  }
  if (!address?.trim() || address.trim().length < 5) {
    return res.status(400).json({ error: 'Vui lòng nhập địa chỉ kho / lấy hàng đầy đủ.' })
  }

  const catId = Number(category_id)
  const category = db.prepare('SELECT id, name FROM Categories WHERE id=?').get(catId)
  if (!category) {
    return res.status(400).json({ error: 'Danh mục kinh doanh không hợp lệ.' })
  }

  const cleanPhone = String(phone).trim()
  const cleanEmail = String(email).trim().toLowerCase()
  const existing = db
    .prepare('SELECT id FROM Sellers WHERE phone=? OR LOWER(email)=?')
    .get(cleanPhone, cleanEmail)
  if (existing) {
    return res.status(409).json({
      error: 'Số điện thoại hoặc email này đã đăng ký gian hàng. Bạn có thể tra cứu để tiếp tục quản lý.'
    })
  }

  const created_at = new Date().toISOString()
  const result = db
    .prepare(
      'INSERT INTO Sellers (shop_name, owner_name, phone, email, address, category_id, description, status, created_at) VALUES (?,?,?,?,?,?,?,?,?)'
    )
    .run(
      shop_name.trim(),
      owner_name.trim(),
      cleanPhone,
      cleanEmail,
      address.trim(),
      catId,
      String(description || '').trim(),
      'Đang hoạt động',
      created_at
    )

  const seller = db
    .prepare(
      'SELECT s.*, c.name AS category_name FROM Sellers s LEFT JOIN Categories c ON c.id=s.category_id WHERE s.id=?'
    )
    .get(result.lastInsertRowid)
  res.status(201).json({ ...seller, products: [] })
})

router.post('/:id/products', (req, res) => {
  const sellerId = Number(req.params.id)
  const seller = db.prepare('SELECT id, shop_name FROM Sellers WHERE id=?').get(sellerId)
  if (!seller) {
    return res.status(404).json({ error: 'Không tìm thấy gian hàng.' })
  }

  const {
    name,
    price,
    category_id,
    description = '',
    image = '',
    barcode = '',
    colors = [],
    sizes = []
  } = req.body || {}

  if (!name?.trim() || name.trim().length < 2) {
    return res.status(400).json({ error: 'Tên sản phẩm cần có ít nhất 2 ký tự.' })
  }
  const numericPrice = Number(price)
  if (!Number.isFinite(numericPrice) || numericPrice < 1000) {
    return res.status(400).json({ error: 'Giá sản phẩm phải tối thiểu 1.000₫.' })
  }
  const catId = Number(category_id)
  const category = db.prepare('SELECT id FROM Categories WHERE id=?').get(catId)
  if (!category) {
    return res.status(400).json({ error: 'Danh mục sản phẩm không hợp lệ.' })
  }
  if (!description?.trim() || description.trim().length < 5) {
    return res.status(400).json({ error: 'Mô tả sản phẩm cần có ít nhất 5 ký tự.' })
  }

  const cleanBarcode = String(barcode || '').trim() || generateBarcode()
  if (!/^[A-Za-z0-9-]{4,32}$/.test(cleanBarcode)) {
    return res.status(400).json({ error: 'Mã vạch chỉ gồm chữ/số (4–32 ký tự).' })
  }
  if (db.prepare('SELECT id FROM Products WHERE barcode=?').get(cleanBarcode)) {
    return res.status(409).json({ error: 'Mã vạch này đã tồn tại trên hệ thống.' })
  }

  const parsedColors = (Array.isArray(colors) ? colors : [])
    .map((c) => {
      if (typeof c === 'string') {
        const clean = c.trim()
        return clean ? { name: clean, hex: COLOR_HEX_MAP[clean] || '#64748b' } : null
      }
      if (c && typeof c.name === 'string' && c.name.trim()) {
        const clean = c.name.trim()
        return { name: clean, hex: c.hex || COLOR_HEX_MAP[clean] || '#64748b' }
      }
      return null
    })
    .filter(Boolean)

  const parsedSizes = (Array.isArray(sizes) ? sizes : [])
    .map((s) => String(s || '').trim())
    .filter(Boolean)

  const cleanImage = String(image || '').trim() || DEFAULT_PRODUCT_IMAGE

  const insert = db.prepare(
    'INSERT INTO Products (name, description, price, image, category_id, barcode, colors, sizes, is_new, featured, seller_id) VALUES (?,?,?,?,?,?,?,?,1,0,?)'
  )
  const info = insert.run(
    name.trim(),
    description.trim(),
    Math.round(numericPrice),
    cleanImage,
    catId,
    cleanBarcode,
    JSON.stringify(parsedColors),
    JSON.stringify(parsedSizes),
    sellerId
  )

  const created = db
    .prepare(
      'SELECT p.*, c.name AS category_name, s.shop_name AS seller_name FROM Products p JOIN Categories c ON c.id=p.category_id LEFT JOIN Sellers s ON s.id=p.seller_id WHERE p.id=?'
    )
    .get(info.lastInsertRowid)
  res.status(201).json(parseProduct(created))
})

router.delete('/:id/products/:productId', (req, res) => {
  const sellerId = Number(req.params.id)
  const productId = Number(req.params.productId)
  const existing = db
    .prepare('SELECT id FROM Products WHERE id=? AND seller_id=?')
    .get(productId, sellerId)
  if (!existing) {
    return res.status(404).json({ error: 'Không tìm thấy sản phẩm thuộc gian hàng này.' })
  }
  db.prepare('DELETE FROM Products WHERE id=? AND seller_id=?').run(productId, sellerId)
  res.json({ ok: true })
})

export default router
