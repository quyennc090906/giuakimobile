import { Router } from 'express'
import { db, parseProduct } from '../database/db.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { saveImage } from '../services/upload.js'

const router = Router()
router.use(requireAuth, requireRole('seller','admin'))
const myShop = (userId) => db.prepare('SELECT * FROM Shops WHERE owner_id=?').get(userId)
function newEan13() {
  for (let tries = 0; tries < 20; tries += 1) {
    const base = `893${String(Math.floor(Math.random() * 1_000_000_000)).padStart(9, '0')}`
    const sum = [...base].reduce((n, digit, index) => n + Number(digit) * (index % 2 ? 3 : 1), 0)
    const code = `${base}${(10 - sum % 10) % 10}`
    if (!db.prepare('SELECT 1 FROM Products WHERE barcode=?').get(code)) return code
  }
  throw new Error('Không tạo được mã EAN-13 duy nhất.')
}

router.get('/overview', (req, res) => {
  const shop = myShop(req.user.id)
  if (!shop) return res.status(404).json({ error: 'Tài khoản chưa có gian hàng.' })
  const productIds = db.prepare('SELECT id FROM Products WHERE shop_id=?').all(shop.id).map((r) => r.id)
  const orders = productIds.length ? db.prepare(`SELECT DISTINCT o.id,o.status,o.total,o.created_at FROM Orders o JOIN OrderItems i ON i.order_id=o.id WHERE i.product_id IN (${productIds.map(() => '?').join(',')}) ORDER BY o.created_at DESC LIMIT 20`).all(...productIds) : []
  const revenue = db.prepare(`SELECT COALESCE(SUM(i.price*i.quantity),0) AS total FROM OrderItems i JOIN Products p ON p.id=i.product_id JOIN Orders o ON o.id=i.order_id WHERE p.shop_id=? AND o.status NOT IN ('Đã hủy','Chờ xác nhận')`).get(shop.id).total
  const low_stock = db.prepare('SELECT COUNT(*) AS n FROM (SELECT p.id,SUM(v.stock) AS stock FROM Products p JOIN ProductVariants v ON v.product_id=p.id WHERE p.shop_id=? GROUP BY p.id HAVING SUM(v.stock)<=5)').get(shop.id).n
  const order_count = db.prepare(`SELECT COUNT(DISTINCT o.id) AS n FROM Orders o JOIN OrderItems i ON i.order_id=o.id JOIN Products p ON p.id=i.product_id WHERE p.shop_id=?`).get(shop.id).n
  const groupSales = (period) => db.prepare(`SELECT strftime(?,o.created_at) AS period,COALESCE(SUM(i.price*i.quantity),0) AS amount FROM Orders o JOIN OrderItems i ON i.order_id=o.id JOIN Products p ON p.id=i.product_id WHERE p.shop_id=? AND o.status NOT IN ('Đã hủy','Chờ xác nhận') GROUP BY period ORDER BY period DESC LIMIT ?`).all(period,shop.id,period==='%Y-%m'?12:period==='%Y-%W'?8:7).reverse()
  const low_stock_products = db.prepare('SELECT p.id,p.name,SUM(v.stock) AS stock FROM Products p JOIN ProductVariants v ON v.product_id=p.id WHERE p.shop_id=? GROUP BY p.id HAVING SUM(v.stock)<=5 ORDER BY stock ASC LIMIT 10').all(shop.id)
  const best_sellers = db.prepare('SELECT p.id,p.name,SUM(i.quantity) AS sold FROM Products p JOIN OrderItems i ON i.product_id=p.id JOIN Orders o ON o.id=i.order_id WHERE p.shop_id=? AND o.status<>\'Đã hủy\' GROUP BY p.id ORDER BY sold DESC LIMIT 5').all(shop.id)
  res.json({ shop, product_count: db.prepare('SELECT COUNT(*) AS n FROM Products WHERE shop_id=?').get(shop.id).n, order_count, new_orders: orders.filter((o) => o.status === 'Chờ xác nhận').length, low_stock, low_stock_products, best_sellers, revenue, sales: { daily: groupSales('%Y-%m-%d'), weekly: groupSales('%Y-%W'), monthly: groupSales('%Y-%m') }, recent_orders: orders })
})

router.post('/products', (req, res) => {
  const shop = myShop(req.user.id)
  if (!shop) return res.status(404).json({ error: 'Chưa có gian hàng.' })
  const { name, description, price, category_id, image = '', barcode = '', colors = [], sizes = [], stock = 0, images = [] } = req.body || {}
  const numericPrice = Number(price); const category = db.prepare('SELECT id FROM Categories WHERE id=?').get(Number(category_id))
  if (typeof name !== 'string' || name.trim().length < 2 || typeof description !== 'string' || description.trim().length < 5 || !Number.isFinite(numericPrice) || numericPrice < 1000 || !category || !Array.isArray(colors) || !Array.isArray(sizes) || !Number.isInteger(Number(stock)) || Number(stock) < 0 || Number(stock) > 100000 || !Array.isArray(images) || images.length > 10) return res.status(400).json({ error: 'Thông tin sản phẩm chưa hợp lệ.' })
  let savedImage; let savedImages
  try { savedImage = saveImage(image) || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=85'; savedImages = images.map((value) => saveImage(value)) }
  catch (error) { return res.status(400).json({ error: error.message }) }
  let cleanBarcode = String(barcode || '').trim()
  if (!cleanBarcode) cleanBarcode = newEan13()
  if (!/^[A-Za-z0-9-]{4,32}$/.test(cleanBarcode)) return res.status(400).json({ error: 'Mã vạch cần có 4–32 chữ hoặc số.' })
  if (db.prepare('SELECT 1 FROM Products WHERE barcode=?').get(cleanBarcode)) return res.status(409).json({ error: 'Mã vạch đã tồn tại.' })
  db.exec('BEGIN IMMEDIATE')
  let result
  try {
    const normalizedColors = colors.map((c) => typeof c === 'string' ? { name: c.trim(), hex: '#a45f46' } : { name: String(c?.name || '').trim(), hex: String(c?.hex || '#a45f46') }).filter((c) => c.name)
    result = db.prepare('INSERT INTO Products(name,description,price,image,category_id,barcode,colors,sizes,is_new,featured,shop_id) VALUES(?,?,?,?,?,?,?,?,1,0,?)').run(name.trim(), description.trim(), Math.round(numericPrice), savedImage, Number(category_id), cleanBarcode, JSON.stringify(normalizedColors), JSON.stringify(sizes), shop.id)
    const colorNames = normalizedColors.map((c) => c.name)
    const sizeNames = sizes.map((s) => String(s || '')).filter(Boolean)
    const variants = colorNames.length || sizeNames.length ? (colorNames.length ? colorNames : ['']).flatMap((color) => (sizeNames.length ? sizeNames : ['']).map((size) => [color,size])) : [['','']]
    const insertVariant = db.prepare('INSERT INTO ProductVariants(product_id,color,size,stock) VALUES(?,?,?,?)')
    for (const [color,size] of variants) insertVariant.run(result.lastInsertRowid,color,size,Number(stock))
    for (let i=0;i<savedImages.length;i++) {
      db.prepare('INSERT INTO ProductImages(product_id,image_url,position) VALUES(?,?,?)').run(result.lastInsertRowid,savedImages[i],i)
    }
    db.exec('COMMIT')
  } catch (error) { db.exec('ROLLBACK'); throw error }
  const product = db.prepare('SELECT p.*,c.name AS category_name FROM Products p JOIN Categories c ON c.id=p.category_id WHERE p.id=?').get(result.lastInsertRowid)
  res.status(201).json(parseProduct(product))
})

router.patch('/products/:id', (req, res) => {
  const shop = myShop(req.user.id); const product = shop && db.prepare('SELECT * FROM Products WHERE id=? AND shop_id=?').get(Number(req.params.id), shop.id)
  if (!product) return res.status(404).json({ error: 'Không tìm thấy sản phẩm của shop.' })
  const { name = product.name, description = product.description, price = product.price, image = product.image, category_id = product.category_id, is_active = product.is_active } = req.body || {}
  if (String(name).trim().length < 2 || String(description).trim().length < 5 || !Number.isFinite(Number(price)) || Number(price) < 1000 || !db.prepare('SELECT id FROM Categories WHERE id=?').get(Number(category_id))) return res.status(400).json({ error: 'Thông tin cập nhật chưa hợp lệ.' })
  let savedImage
  try { savedImage = saveImage(image) } catch (error) { return res.status(400).json({ error: error.message }) }
  db.prepare('UPDATE Products SET name=?,description=?,price=?,image=?,category_id=?,is_active=? WHERE id=? AND shop_id=?').run(String(name).trim(), String(description).trim(), Math.round(Number(price)), savedImage, Number(category_id), is_active ? 1 : 0, product.id, shop.id)
  res.json(parseProduct(db.prepare('SELECT p.*,c.name AS category_name FROM Products p JOIN Categories c ON c.id=p.category_id WHERE p.id=?').get(product.id)))
})

router.delete('/products/:id', (req, res) => {
  const shop = myShop(req.user.id)
  if (!shop) return res.status(404).json({ error: 'Chưa có gian hàng.' })
  const result = db.prepare('DELETE FROM Products WHERE id=? AND shop_id=?').run(Number(req.params.id), shop.id)
  if (!result.changes) return res.status(404).json({ error: 'Không tìm thấy sản phẩm của shop.' })
  res.json({ ok: true })
})

router.get('/orders', (req, res) => {
  const shop = myShop(req.user.id); if (!shop) return res.status(404).json({ error: 'Chưa có gian hàng.' })
  res.json(db.prepare(`SELECT DISTINCT o.* FROM Orders o JOIN OrderItems i ON i.order_id=o.id JOIN Products p ON p.id=i.product_id WHERE p.shop_id=? ORDER BY o.created_at DESC`).all(shop.id).map((o) => ({ ...o, items: db.prepare('SELECT i.* FROM OrderItems i JOIN Products p ON p.id=i.product_id WHERE i.order_id=? AND p.shop_id=?').all(o.id, shop.id) })))
})

router.patch('/orders/:id/status', (req, res) => {
  const shop = myShop(req.user.id); if (!shop) return res.status(404).json({ error: 'Chưa có gian hàng.' })
  const order = db.prepare(`SELECT DISTINCT o.* FROM Orders o JOIN OrderItems i ON i.order_id=o.id JOIN Products p ON p.id=i.product_id WHERE o.id=? AND p.shop_id=?`).get(req.params.id, shop.id)
  if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng của shop.' })
  const allowed = { 'Chờ xác nhận': 'Đang chuẩn bị', 'Đang chuẩn bị': 'Đang giao', 'Đang giao': 'Hoàn tất' }
  if (req.body?.status !== allowed[order.status]) return res.status(400).json({ error: 'Trạng thái đơn hàng không hợp lệ.' })
  db.prepare('UPDATE Orders SET status=? WHERE id=?').run(req.body.status, order.id)
  res.json({ ...db.prepare('SELECT * FROM Orders WHERE id=?').get(order.id), status: req.body.status })
})

export default router
