/**
 * Lightweight in-memory fixed-window rate limiter keyed by client IP.
 */
export function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 30, message = 'Quá nhiều yêu cầu, vui lòng thử lại sau.' } = {}) {
  const hits = new Map()

  const timer = setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of hits) {
      if (now >= entry.resetAt) hits.delete(key)
    }
  }, windowMs)
  timer.unref?.()

  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown'
    const now = Date.now()
    let entry = hits.get(ip)
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs }
      hits.set(ip, entry)
    }
    entry.count += 1
    if (entry.count > max) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000))
      res.setHeader('Retry-After', String(retryAfter))
      return res.status(429).json({ error: message })
    }
    next()
  }
}
