// One place for JWT + cookie settings, shared by the auth routes and middleware.
const jwt = require('jsonwebtoken')

const cookieName = process.env.COOKIE_NAME || 'token'
const jwtSecret = process.env.JWT_SECRET
const jwtExpiresIn = process.env.JWT_EXPIRES_IN || '7d'
const isProd = process.env.NODE_ENV === 'production'

if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be set in .env and be at least 32 characters long')
}

const cookieOptions = {
  httpOnly: true, // JS in the page can't read it (protects against token theft via XSS)
  sameSite: 'lax',
  secure: isProd, // HTTPS-only in production
  path: '/',
}

function setAuthCookie(res, userId, remember) {
  const token = jwt.sign({ id: userId }, jwtSecret, { expiresIn: remember ? jwtExpiresIn : '1d' })
  const decoded = jwt.decode(token)
  res.cookie(cookieName, token, {
    ...cookieOptions,
    // "remember me" -> persistent cookie matching the token's lifetime; otherwise a session cookie
    ...(remember ? { maxAge: (decoded.exp - decoded.iat) * 1000 } : {}),
  })
}

function clearAuthCookie(res) {
  res.clearCookie(cookieName, cookieOptions)
}

function readPayload(req) {
  const token = req.cookies && req.cookies[cookieName]
  if (!token) return null
  try {
    return jwt.verify(token, jwtSecret)
  } catch {
    return null
  }
}

// Loads the logged-in user from the cookie, or null.
// Rejects tokens issued before the user's last password change (e.g. after a reset).
async function userFromRequest(req, User) {
  const payload = readPayload(req)
  if (!payload) return null
  const user = await User.findById(payload.id)
  if (!user) return null
  if (user.passwordChangedAt && payload.iat * 1000 < user.passwordChangedAt.getTime()) return null
  return user
}

module.exports = { setAuthCookie, clearAuthCookie, userFromRequest }
