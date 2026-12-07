import 'dotenv/config'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import products from './routes/products.js'
import orders from './routes/orders.js'
import sellers from './routes/sellers.js'
import auth from './routes/auth.js'
import shops from './routes/shops.js'
import seller from './routes/seller.js'
import payments from './routes/payments.js'
import { optionalAuth } from './middleware/auth.js'
import { db } from './database/db.js'

const app = express()
const port = Number(process.env.PORT) || 4000
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
const here = path.dirname(fileURLToPath(import.meta.url))
const clientDist = path.resolve(here, '../client/dist')

app.use(cors({ origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)) }))
app.use(express.json({ limit: '8mb' }))
app.use(optionalAuth)
app.use('/uploads', express.static(path.join(here, 'uploads'), { fallthrough: false, maxAge: '7d' }))

app.get('/api/health', (_req, res) => res.json({ ok: true, database: 'SQLite' }))
app.get('/api/categories', (_req, res) =>
  res.json(db.prepare('SELECT id,name,parent_id FROM Categories ORDER BY id').all())
)
app.use('/api/products', products)
app.use('/api/orders', orders)
app.use('/api/auth', auth)
app.use('/api/shops', shops)
app.use('/api/seller', seller)
app.use('/api/payments', payments)
app.use('/api/sellers', sellers)
app.use('/api', (_req, res) => res.status(404).json({ error: 'Không tìm thấy endpoint API.' }))

if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist))
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'))
  })
}

app.use((err, _req, res, _next) => {
  console.error(err)
  res.status(500).json({ error: 'Lỗi máy chủ, vui lòng thử lại.' })
})

if (process.env.NODE_ENV !== 'test') {
  app.listen(port, () => console.log(`SwiftShop API running at http://localhost:${port}`))
}

export default app
