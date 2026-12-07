import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { db } from '../database/db.js'
import { requireAuth, signToken } from '../middleware/auth.js'
import { createRateLimiter } from '../middleware/rateLimit.js'

const router = Router()
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 120,
  message: 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.'
})
const strictAuthLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_STRICT_RATE_LIMIT_MAX) || 20,
  message: 'Quá nhiều lần thử đăng nhập hoặc đăng ký. Vui lòng thử lại sau 15 phút.'
})
router.use(authLimiter)
const publicUser = (user) => ({ id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, avatar: user.avatar || '' })
const validEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim())
const validPhone = (v) => !v || /^\d{10}$/.test(String(v).replace(/\D/g, ''))

router.post('/register', strictAuthLimiter, async (req, res) => {
  const { name, email, phone = '', password } = req.body || {}
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 120 || !validEmail(email) || !validPhone(phone) || typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return res.status(400).json({ error: 'Nhập họ tên, email hợp lệ, số điện thoại 10 số và mật khẩu từ 8 ký tự.' })
  }
  try {
    const hash = await bcrypt.hash(password, 12)
    const result = db.prepare('INSERT INTO Users(name,email,phone,password_hash,role,created_at) VALUES(?,?,?,?,?,?)').run(name.trim(), email.trim().toLowerCase(), String(phone).trim(), hash, 'buyer', new Date().toISOString())
    const user = db.prepare('SELECT * FROM Users WHERE id=?').get(result.lastInsertRowid)
    res.status(201).json({ token: signToken(user), user: publicUser(user) })
  } catch (error) {
    if (String(error.message).includes('UNIQUE')) return res.status(409).json({ error: 'Email này đã được đăng ký.' })
    throw error
  }
})

router.post('/login', strictAuthLimiter, async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase()
  const password = req.body?.password
  const user = db.prepare('SELECT * FROM Users WHERE email=?').get(email)
  if (!user || typeof password !== 'string' || !(await bcrypt.compare(password, user.password_hash))) return res.status(401).json({ error: 'Email hoặc mật khẩu chưa đúng.' })
  res.json({ token: signToken(user), user: publicUser(user) })
})

router.post('/logout', (_req, res) => {
  res.json({ ok: true })
})

router.get('/me', requireAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM Users WHERE id=?').get(req.user.id)
  if (!user) return res.status(401).json({ error: 'Tài khoản không còn tồn tại.' })
  res.json({ user: publicUser(user), addresses: db.prepare('SELECT id,recipient,phone,address,is_default FROM Addresses WHERE user_id=? ORDER BY is_default DESC,id DESC').all(user.id) })
})

router.patch('/me', requireAuth, (req, res) => {
  const { name, phone, avatar = '' } = req.body || {}
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 120 || !validPhone(phone) || typeof avatar !== 'string' || avatar.length > 200000) return res.status(400).json({ error: 'Thông tin hồ sơ chưa hợp lệ.' })
  db.prepare('UPDATE Users SET name=?,phone=?,avatar=? WHERE id=?').run(name.trim(), String(phone || '').trim(), avatar, req.user.id)
  res.json({ user: publicUser(db.prepare('SELECT * FROM Users WHERE id=?').get(req.user.id)) })
})

router.patch('/password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {}
  const user = db.prepare('SELECT * FROM Users WHERE id=?').get(req.user.id)
  if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128 || !(await bcrypt.compare(String(currentPassword || ''), user.password_hash))) return res.status(400).json({ error: 'Mật khẩu hiện tại không đúng hoặc mật khẩu mới chưa đủ 8 ký tự.' })
  db.prepare('UPDATE Users SET password_hash=? WHERE id=?').run(await bcrypt.hash(newPassword, 12), user.id)
  res.json({ ok: true })
})

router.post('/addresses', requireAuth, (req, res) => {
  const { recipient, phone, address, is_default = false } = req.body || {}
  if (typeof recipient !== 'string' || recipient.trim().length < 2 || !/^\d{10}$/.test(String(phone || '').replace(/\D/g, '')) || typeof address !== 'string' || address.trim().length < 8) return res.status(400).json({ error: 'Thông tin địa chỉ chưa hợp lệ.' })
  db.exec('BEGIN IMMEDIATE')
  let save
  try {
    if (is_default) db.prepare('UPDATE Addresses SET is_default=0 WHERE user_id=?').run(req.user.id)
    const info = db.prepare('INSERT INTO Addresses(user_id,recipient,phone,address,is_default) VALUES(?,?,?,?,?)').run(req.user.id, recipient.trim(), String(phone).trim(), address.trim(), is_default ? 1 : 0)
    save = db.prepare('SELECT id,recipient,phone,address,is_default FROM Addresses WHERE id=?').get(info.lastInsertRowid)
    db.exec('COMMIT')
  } catch (error) { db.exec('ROLLBACK'); throw error }
  res.status(201).json(save)
})

router.patch('/addresses/:id/default', requireAuth, (req, res) => {
  const found = db.prepare('SELECT id FROM Addresses WHERE id=? AND user_id=?').get(Number(req.params.id), req.user.id)
  if (!found) return res.status(404).json({ error: 'Không tìm thấy địa chỉ.' })
  db.exec('BEGIN IMMEDIATE')
  try { db.prepare('UPDATE Addresses SET is_default=0 WHERE user_id=?').run(req.user.id); db.prepare('UPDATE Addresses SET is_default=1 WHERE id=?').run(found.id); db.exec('COMMIT') }
  catch (error) { db.exec('ROLLBACK'); throw error }
  res.json({ ok: true })
})

router.delete('/addresses/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM Addresses WHERE id=? AND user_id=?').run(Number(req.params.id), req.user.id)
  res.json({ ok: true })
})

export default router
