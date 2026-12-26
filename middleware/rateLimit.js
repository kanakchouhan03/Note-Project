// Tiny in-memory rate limiter (no extra dependency).
// Fine for a single server process; use express-rate-limit + a shared store if you scale out.

function rateLimit({ windowMs, max, message = 'Too many attempts. Please try again later.' }) {
  const hits = new Map() // key -> { count, resetAt }

  // Periodically forget expired entries so the map can't grow forever.
  setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key)
  }, windowMs).unref()

  return (req, res, next) => {
    const now = Date.now()
    const key = req.ip
    let entry = hits.get(key)
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs }
      hits.set(key, entry)
    }
    entry.count++
    if (entry.count > max) {
      res.set('Retry-After', Math.ceil((entry.resetAt - now) / 1000))
      return res.status(429).json({ message })
    }
    next()
  }
}

module.exports = rateLimit
