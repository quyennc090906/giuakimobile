import { Router } from 'express'
import { db, parseProduct } from '../database/db.js'

const router = Router()

function normalizeText(value = '') {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
}

router.get('/', (req, res) => {
  const { q = '', category = '', featured, is_new, sort = '' } = req.query
  const where = ['p.is_active=1']
  const args = []

  if (category !== '') {
    const catId = Number(category)
    if (!Number.isInteger(catId) || catId < 1) {
      return res.json([])
    }
    where.push('p.category_id IN (SELECT id FROM Categories WHERE id=? OR parent_id=?)')
    args.push(catId, catId)
  }
  if (featured === 'true') where.push('p.featured=1')
  if (is_new === 'true') where.push('p.is_new=1')

  let orderBy = 'ORDER BY p.id ASC'
  if (sort === 'price_asc') orderBy = 'ORDER BY p.price ASC, p.id ASC'
  else if (sort === 'price_desc') orderBy = 'ORDER BY p.price DESC, p.id ASC'
  else if (sort === 'newest') orderBy = 'ORDER BY p.is_new DESC, p.id DESC'
  else if (sort === 'featured') orderBy = 'ORDER BY p.featured DESC, p.id ASC'

  const sql = `SELECT p.*, c.name AS category_name, COALESCE(sh.name,s.shop_name) AS seller_name, sh.slug AS shop_slug FROM Products p JOIN Categories c ON c.id=p.category_id LEFT JOIN Sellers s ON s.id=p.seller_id LEFT JOIN Shops sh ON sh.id=p.shop_id ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ${orderBy}`
  let rows = db.prepare(sql).all(...args).map(parseProduct)

  const trimmedQuery = String(q || '').trim()
  if (trimmedQuery) {
    const lowerRaw = trimmedQuery.toLocaleLowerCase('vi-VN')
    const normalizedQuery = normalizeText(trimmedQuery)
    const hasDiacritics = normalizedQuery !== lowerRaw

    rows = rows.filter((p) => {
      const nameLower = p.name.toLocaleLowerCase('vi-VN')
      const descLower = p.description.toLocaleLowerCase('vi-VN')
      const catLower = (p.category_name || '').toLocaleLowerCase('vi-VN')
      if (
        nameLower.includes(lowerRaw) ||
        descLower.includes(lowerRaw) ||
        catLower.includes(lowerRaw) ||
        p.barcode === trimmedQuery
      ) {
        return true
      }
      if (hasDiacritics) return false
      return (
        normalizeText(p.name).includes(normalizedQuery) ||
        normalizeText(p.description).includes(normalizedQuery) ||
        normalizeText(p.category_name).includes(normalizedQuery) ||
        p.barcode.includes(trimmedQuery)
      )
    })
  }

  res.json(rows)
})

router.get('/barcode/:barcode', (req, res) => {
  const barcode = String(req.params.barcode || '').trim()
  const p = db
    .prepare('SELECT p.*,c.name AS category_name,COALESCE(sh.name,s.shop_name) AS seller_name,sh.slug AS shop_slug FROM Products p JOIN Categories c ON c.id=p.category_id LEFT JOIN Sellers s ON s.id=p.seller_id LEFT JOIN Shops sh ON sh.id=p.shop_id WHERE p.barcode=? AND p.is_active=1')
    .get(barcode)
  if (!p) return res.status(404).json({ error: 'Không tìm thấy sản phẩm với mã này.' })
  res.json(parseProduct(p))
})

router.get('/:id', (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id < 1) {
    return res.status(404).json({ error: 'Không tìm thấy sản phẩm.' })
  }
  const p = db
    .prepare('SELECT p.*,c.name AS category_name,COALESCE(sh.name,s.shop_name) AS seller_name,sh.slug AS shop_slug,sh.logo AS shop_logo,sh.description AS shop_description,sh.created_at AS shop_created_at FROM Products p JOIN Categories c ON c.id=p.category_id LEFT JOIN Sellers s ON s.id=p.seller_id LEFT JOIN Shops sh ON sh.id=p.shop_id WHERE p.id=? AND p.is_active=1')
    .get(id)
  if (!p) return res.status(404).json({ error: 'Không tìm thấy sản phẩm.' })
  const product = parseProduct(p)
  product.variants = db.prepare('SELECT color,size,stock FROM ProductVariants WHERE product_id=? ORDER BY color,size').all(id)
  product.images = db.prepare('SELECT image_url FROM ProductImages WHERE product_id=? ORDER BY position,id').all(id).map((row) => row.image_url)
  res.json(product)
})

export default router
