import { Router } from 'express'
import { db, parseProduct } from '../database/db.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()
const slugify = (value) => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 55) || 'shop'
const publicShopSql = `SELECT s.*,u.name AS owner_name,(SELECT COUNT(*) FROM Products p WHERE p.shop_id=s.id) AS product_count,(SELECT COUNT(*) FROM ShopFollows f WHERE f.shop_id=s.id) AS follower_count FROM Shops s JOIN Users u ON u.id=s.owner_id`

router.post('/', requireAuth, (req, res) => {
  const { name, description = '', address, phone, cover_image = '', logo = '', bank_info = '' } = req.body || {}
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100 || typeof address !== 'string' || address.trim().length < 5 || !/^\d{10}$/.test(String(phone || '').replace(/\D/g, '')) || typeof description !== 'string' || description.length > 2000) return res.status(400).json({ error: 'Vui lòng kiểm tra tên shop, địa chỉ, số điện thoại và mô tả.' })
  if (db.prepare('SELECT id FROM Shops WHERE owner_id=?').get(req.user.id)) return res.status(409).json({ error: 'Tài khoản này đã có gian hàng.' })
  let slug = slugify(name.trim()); let suffix = 2
  while (db.prepare('SELECT id FROM Shops WHERE slug=?').get(slug)) slug = `${slugify(name.trim())}-${suffix++}`
  const timestamp = new Date().toISOString()
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = db.prepare('INSERT INTO Shops(owner_id,name,slug,description,cover_image,logo,address,phone,bank_info,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(req.user.id, name.trim(), slug, description.trim(), cover_image, logo, address.trim(), String(phone).trim(), bank_info, 'pending', timestamp)
    db.prepare("UPDATE Users SET role='seller',phone=CASE WHEN phone='' THEN ? ELSE phone END WHERE id=?").run(String(phone).trim(), req.user.id)
    db.exec('COMMIT')
    return res.status(201).json(db.prepare(`${publicShopSql} WHERE s.id=?`).get(result.lastInsertRowid))
  } catch (error) { db.exec('ROLLBACK'); if (String(error.message).includes('UNIQUE')) return res.status(409).json({ error: 'Tên hoặc đường dẫn shop đã được sử dụng.' }); throw error }
})

router.get('/mine', requireAuth, requireRole('seller','admin'), (req, res) => {
  const shop = db.prepare(`${publicShopSql} WHERE s.owner_id=?`).get(req.user.id)
  if (!shop) return res.status(404).json({ error: 'Tài khoản chưa có gian hàng.' })
  const products = db.prepare('SELECT p.*,c.name AS category_name,(SELECT COALESCE(SUM(stock),0) FROM ProductVariants v WHERE v.product_id=p.id) AS stock FROM Products p JOIN Categories c ON c.id=p.category_id WHERE p.shop_id=? ORDER BY p.id DESC').all(shop.id).map(parseProduct)
  res.json({ ...shop, products })
})

router.patch('/mine', requireAuth, requireRole('seller','admin'), (req, res) => {
  const shop = db.prepare('SELECT id FROM Shops WHERE owner_id=?').get(req.user.id)
  if (!shop) return res.status(404).json({ error: 'Tài khoản chưa có gian hàng.' })
  const fields = ['name','description','cover_image','logo','address','phone','bank_info']
  const set = []; const params = []
  for (const key of fields) if (req.body?.[key] !== undefined) { if (typeof req.body[key] !== 'string' || req.body[key].length > (key === 'description' ? 2000 : 1000)) return res.status(400).json({ error: `Trường ${key} không hợp lệ.` }); set.push(`${key}=?`); params.push(req.body[key].trim()) }
  if (!set.length) return res.status(400).json({ error: 'Không có thông tin nào để cập nhật.' })
  db.prepare(`UPDATE Shops SET ${set.join(',')} WHERE id=?`).run(...params, shop.id)
  res.json(db.prepare(`${publicShopSql} WHERE s.id=?`).get(shop.id))
})

router.post('/:slug/follow', requireAuth, (req, res) => {
  const shop = db.prepare('SELECT id FROM Shops WHERE slug=?').get(req.params.slug)
  if (!shop) return res.status(404).json({ error: 'Không tìm thấy shop.' })
  db.prepare('INSERT OR IGNORE INTO ShopFollows(user_id,shop_id,created_at) VALUES(?,?,?)').run(req.user.id, shop.id, new Date().toISOString())
  res.json({ following: true })
})

router.delete('/:slug/follow', requireAuth, (req, res) => {
  const shop = db.prepare('SELECT id FROM Shops WHERE slug=?').get(req.params.slug)
  if (!shop) return res.status(404).json({ error: 'Không tìm thấy shop.' })
  db.prepare('DELETE FROM ShopFollows WHERE user_id=? AND shop_id=?').run(req.user.id, shop.id)
  res.json({ following: false })
})

router.get('/:slug', (req, res) => {
  const shop = db.prepare(`${publicShopSql} WHERE s.slug=?`).get(req.params.slug)
  if (!shop) return res.status(404).json({ error: 'Không tìm thấy shop.' })
  const { q = '', sort = 'newest' } = req.query
  const order = sort === 'price_asc' ? 'p.price ASC' : sort === 'price_desc' ? 'p.price DESC' : 'p.id DESC'
  const query = `%${String(q).trim().slice(0,80)}%`
  const products = db.prepare(`SELECT p.*,c.name AS category_name FROM Products p JOIN Categories c ON c.id=p.category_id WHERE p.shop_id=? AND p.is_active=1 AND p.name LIKE ? ORDER BY ${order}`).all(shop.id, query).map(parseProduct)
  const following = req.user ? Boolean(db.prepare('SELECT 1 FROM ShopFollows WHERE user_id=? AND shop_id=?').get(req.user.id, shop.id)) : false
  res.json({ ...shop, products, following })
})

export default router
