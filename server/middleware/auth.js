import jwt from 'jsonwebtoken'
import { db } from '../database/db.js'

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) throw new Error('JWT_SECRET bắt buộc phải được cấu hình trong môi trường production.')
const secret = process.env.JWT_SECRET || 'swiftshop-dev-secret-change-me'

export function optionalAuth(req, _res, next) {
  const value = req.headers.authorization || ''
  if (value.startsWith('Bearer ')) {
    try { req.user = jwt.verify(value.slice(7), secret) } catch { /* invalid/expired token is treated as guest */ }
  }
  next()
}

export function requireAuth(req, res, next) {
  optionalAuth(req, res, () => {
    if (!req.user) return res.status(401).json({ error: 'Vui lòng đăng nhập để tiếp tục.' })
    next()
  })
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Vui lòng đăng nhập để tiếp tục.' })
    const user = db.prepare('SELECT role FROM Users WHERE id=?').get(req.user.id)
    if (!user || !roles.includes(user.role)) return res.status(403).json({ error: 'Bạn không có quyền thực hiện thao tác này.' })
    req.user.role = user.role
    next()
  }
}

export const signToken = (user) => jwt.sign({ id: user.id, email: user.email, role: user.role }, secret, { expiresIn: '7d' })
