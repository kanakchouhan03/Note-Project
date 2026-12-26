const mongoose = require('mongoose')
const { LIMITS } = require('../utils/validators')

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: LIMITS.nameMax },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: LIMITS.emailMax },
  password: { type: String, required: true, select: false }, // never returned unless asked for explicitly

  // Password reset: only a SHA-256 hash of the emailed token is stored
  resetTokenHash: { type: String, select: false, index: { sparse: true } },
  resetTokenExpires: { type: Date, select: false },
  // Login tokens issued before this time are rejected (set when the password changes)
  passwordChangedAt: { type: Date },
}, { timestamps: true })

module.exports = mongoose.model('User', userSchema)
