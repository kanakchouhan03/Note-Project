const User = require('../models/user')
const { userFromRequest, clearAuthCookie } = require('../utils/token')

async function auth(req, res, next) {
  try {
    const user = await userFromRequest(req, User)
    if (!user) {
      clearAuthCookie(res)
      return res.status(401).json({ message: 'Not authenticated' })
    }
    req.user = user
    next()
  } catch (err) {
    next(err)
  }
}

module.exports = auth
