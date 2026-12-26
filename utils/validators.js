// Server-side validation rules.
// Keep these in sync with public/js/validation.js (the browser copy).
// The browser checks are for UX; these are the ones that actually protect the app.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i
const NAME_RE = /^[\p{L}][\p{L} '.-]*$/u

const LIMITS = {
  nameMin: 2,
  nameMax: 50,
  emailMax: 254,
  passwordMin: 8,
  passwordMax: 72, // bcrypt ignores bytes beyond 72
  titleMax: 120,
  contentMax: 5000,
}

const asString = (v) => (typeof v === 'string' ? v : '')

function validateName(raw) {
  const name = asString(raw).trim().replace(/\s+/g, ' ')
  if (!name) return { error: 'Name is required' }
  if (name.length < LIMITS.nameMin || name.length > LIMITS.nameMax)
    return { error: `Name must be ${LIMITS.nameMin}-${LIMITS.nameMax} characters` }
  if (!NAME_RE.test(name)) return { error: 'Name can only contain letters, spaces, . \' and -' }
  return { value: name }
}

function validateEmail(raw) {
  const email = asString(raw).trim().toLowerCase()
  if (!email) return { error: 'Email is required' }
  if (email.length > LIMITS.emailMax || !EMAIL_RE.test(email)) return { error: 'Enter a valid email address' }
  return { value: email }
}

// Returns the list of unmet rules (empty list = strong enough).
function passwordProblems(pw, { name = '', email = '' } = {}) {
  const problems = []
  if (pw.length < LIMITS.passwordMin) problems.push(`at least ${LIMITS.passwordMin} characters`)
  if (Buffer.byteLength(pw, 'utf8') > LIMITS.passwordMax) problems.push(`at most ${LIMITS.passwordMax} characters`)
  if (!/[a-z]/.test(pw)) problems.push('a lowercase letter')
  if (!/[A-Z]/.test(pw)) problems.push('an uppercase letter')
  if (!/\d/.test(pw)) problems.push('a number')
  if (!/[^A-Za-z0-9]/.test(pw)) problems.push('a symbol')
  if (/\s/.test(pw)) problems.push('no spaces')
  const lower = pw.toLowerCase()
  const local = email.split('@')[0].toLowerCase()
  const firstName = name.split(' ')[0].toLowerCase()
  if ((local.length >= 3 && lower.includes(local)) || (firstName.length >= 3 && lower.includes(firstName)))
    problems.push('no part of your name or email')
  return problems
}

function validateNewPassword(raw, ctx) {
  const pw = asString(raw)
  if (!pw) return { error: 'Password is required' }
  const problems = passwordProblems(pw, ctx)
  if (problems.length) return { error: `Password must have ${problems.join(', ')}` }
  return { value: pw }
}

function validateNote(body, { partial = false } = {}) {
  const out = {}
  const has = (k) => body && Object.prototype.hasOwnProperty.call(body, k)

  if (!partial || has('title')) {
    const title = asString(body && body.title).trim()
    if (!title) return { error: 'Title is required' }
    if (title.length > LIMITS.titleMax) return { error: `Title must be at most ${LIMITS.titleMax} characters` }
    out.title = title
  }
  if (!partial || has('content')) {
    const content = asString(body && body.content).trim()
    if (content.length > LIMITS.contentMax) return { error: `Content must be at most ${LIMITS.contentMax} characters` }
    out.content = content
  }
  if (partial && !Object.keys(out).length) return { error: 'Nothing to update' }
  return { value: out }
}

module.exports = { LIMITS, validateName, validateEmail, validateNewPassword, validateNote }
