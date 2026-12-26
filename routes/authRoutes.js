const express = require('express')
const crypto = require('crypto')
const bcrypt = require('bcryptjs')
const User = require('../models/user')
const rateLimit = require('../middleware/rateLimit')
const { sendMail } = require('../utils/mailer')
const { setAuthCookie, clearAuthCookie, userFromRequest } = require('../utils/token')
const { validateName, validateEmail, validateNewPassword } = require('../utils/validators')

const router = express.Router()
const SALT_ROUNDS = 12
const RESET_TTL_MS = 30 * 60 * 1000 // reset links work for 30 minutes
// Links in emails must use a fixed base URL – never the request's Host header,
// which an attacker could fake to make the email point at their own site.
const APP_URL = (process.env.APP_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/+$/, '')

// 10 login / register attempts per IP per 15 minutes
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 })
// 5 reset emails per IP per 15 minutes (each one sends an email)
const forgotLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 5 })
// Opening the link + trying new passwords. The token has 256 bits of randomness,
// so this limit is about abuse, not guessing.
const resetLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30 })

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex')
const isTokenShape = (t) => typeof t === 'string' && /^[a-f0-9]{64}$/.test(t)

// A real hash to compare against when the email doesn't exist, so a wrong email
// takes as long as a wrong password (prevents discovering accounts by timing).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', SALT_ROUNDS)

const safeUser = (u) => ({ _id: u._id, name: u.name, email: u.email })

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const body = req.body || {}
    const name = validateName(body.name)
    if (name.error) return res.status(400).json({ message: name.error, field: 'name' })
    const email = validateEmail(body.email)
    if (email.error) return res.status(400).json({ message: email.error, field: 'email' })
    const password = validateNewPassword(body.password, { name: name.value, email: email.value })
    if (password.error) return res.status(400).json({ message: password.error, field: 'password' })

    if (await User.exists({ email: email.value }))
      return res.status(409).json({ message: 'An account with this email already exists', field: 'email' })

    const hashed = await bcrypt.hash(password.value, SALT_ROUNDS)
    const user = await User.create({ name: name.value, email: email.value, password: hashed })

    setAuthCookie(res, user._id, true)
    res.status(201).json({ user: safeUser(user) })
  } catch (err) {
    if (err.code === 11000) // unique index race: two sign-ups with the same email at once
      return res.status(409).json({ message: 'An account with this email already exists', field: 'email' })
    next(err)
  }
})

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const body = req.body || {}
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body.password === 'string' ? body.password : ''
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' })

    const user = await User.findOne({ email }).select('+password')
    const match = await bcrypt.compare(password, user ? user.password : DUMMY_HASH)
    if (!user || !match) return res.status(401).json({ message: 'Incorrect email or password' })

    setAuthCookie(res, user._id, body.remember === true)
    res.json({ user: safeUser(user) })
  } catch (err) {
    next(err)
  }
})

router.post('/logout', (req, res) => {
  clearAuthCookie(res)
  res.json({ message: 'Logged out' })
})

// Current user (or null) – used by the pages to decide what to show
router.get('/me', async (req, res, next) => {
  try {
    const user = await userFromRequest(req, User)
    res.json({ user: user ? safeUser(user) : null })
  } catch (err) {
    next(err)
  }
})

// ---------- Forgot / reset password ----------

// Step 1: user enters their email. The reply is the same whether or not an account
// exists, so this can't be used to find out who has an account.
router.post('/forgot-password', forgotLimiter, async (req, res, next) => {
  try {
    const email = validateEmail((req.body || {}).email)
    if (email.error) return res.status(400).json({ message: email.error, field: 'email' })

    const generic = { message: 'If an account exists for that email, we’ve sent a link to reset the password.' }
    const user = await User.findOne({ email: email.value })
    if (!user) return res.json(generic)

    const token = crypto.randomBytes(32).toString('hex')
    user.resetTokenHash = hashToken(token)
    user.resetTokenExpires = new Date(Date.now() + RESET_TTL_MS)
    await user.save()

    // Token goes in the #fragment so it isn't sent to servers or written to access logs
    const link = `${APP_URL}/reset-password.html#token=${token}`
    // Not awaited: replying before the email is sent keeps response times the same for all emails
    sendMail({
      to: user.email,
      subject: 'Reset your Notify password',
      text: `Hi ${user.name},\n\nSomeone asked to reset the password for your Notify account.\n` +
        `Open this link to choose a new password (it expires in 30 minutes):\n\n${link}\n\n` +
        `If you didn't ask for this, you can ignore this email; your password won't change.`,
      html: `<p>Hi ${escapeHtml(user.name)},</p><p>Someone asked to reset the password for your Notify account.</p>` +
        `<p><a href="${link}">Choose a new password</a> (this link expires in 30 minutes).</p>` +
        `<p>If you didn't ask for this, you can ignore this email; your password won't change.</p>`,
    }).catch((err) => console.error('[mail] failed to send reset email:', err.message))

    res.json(generic)
  } catch (err) {
    next(err)
  }
})

async function findUserByResetToken(token) {
  if (!isTokenShape(token)) return null
  return User.findOne({ resetTokenHash: hashToken(token), resetTokenExpires: { $gt: new Date() } })
    .select('+password +resetTokenHash +resetTokenExpires')
}

// Lets the reset page say "link expired" before the user types a new password
router.post('/reset-password/verify', resetLimiter, async (req, res, next) => {
  try {
    const user = await findUserByResetToken((req.body || {}).token)
    if (!user) return res.status(400).json({ message: 'This reset link is invalid or has expired.' })
    res.json({ ok: true, name: user.name, email: user.email })
  } catch (err) {
    next(err)
  }
})

// Step 2: user opens the emailed link and picks a new password
router.post('/reset-password', resetLimiter, async (req, res, next) => {
  try {
    const body = req.body || {}
    const user = await findUserByResetToken(body.token)
    if (!user) return res.status(400).json({ message: 'This reset link is invalid or has expired.' })

    const password = validateNewPassword(body.password, { name: user.name, email: user.email })
    if (password.error) return res.status(400).json({ message: password.error, field: 'password' })
    if (await bcrypt.compare(password.value, user.password))
      return res.status(400).json({ message: 'New password must be different from your current one', field: 'password' })

    user.password = await bcrypt.hash(password.value, SALT_ROUNDS)
    user.resetTokenHash = undefined // one-time use
    user.resetTokenExpires = undefined
    // Whole seconds, to match JWT "iat"; signs out every existing session
    user.passwordChangedAt = new Date(Math.floor(Date.now() / 1000) * 1000)
    await user.save()

    clearAuthCookie(res)
    res.json({ message: 'Password updated. You can now log in.' })
  } catch (err) {
    next(err)
  }
})

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}

module.exports = router
