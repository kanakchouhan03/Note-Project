// Browser copy of the validation rules – keep in sync with utils/validators.js.
// These give instant feedback; the server re-checks everything.
window.Validators = (() => {
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i
  const NAME_RE = /^[\p{L}][\p{L} '.-]*$/u
  const LIMITS = { nameMin: 2, nameMax: 50, emailMax: 254, passwordMin: 8, passwordMax: 72, titleMax: 120, contentMax: 5000 }

  function name(v) {
    v = v.trim().replace(/\s+/g, ' ')
    if (!v) return 'Name is required'
    if (v.length < LIMITS.nameMin || v.length > LIMITS.nameMax) return `Name must be ${LIMITS.nameMin}-${LIMITS.nameMax} characters`
    if (!NAME_RE.test(v)) return "Name can only contain letters, spaces, . ' and -"
    return ''
  }

  function email(v) {
    v = v.trim()
    if (!v) return 'Email is required'
    if (v.length > LIMITS.emailMax || !EMAIL_RE.test(v)) return 'Enter a valid email address'
    return ''
  }

  // Each rule: id, label shown in the checklist, test(pw, ctx)
  const passwordRules = [
    { id: 'len', label: `${LIMITS.passwordMin}+ characters`, test: (p) => p.length >= LIMITS.passwordMin && new TextEncoder().encode(p).length <= LIMITS.passwordMax },
    { id: 'lower', label: 'Lowercase letter', test: (p) => /[a-z]/.test(p) },
    { id: 'upper', label: 'Uppercase letter', test: (p) => /[A-Z]/.test(p) },
    { id: 'digit', label: 'Number', test: (p) => /\d/.test(p) },
    { id: 'symbol', label: 'Symbol (!@#…)', test: (p) => /[^A-Za-z0-9]/.test(p) },
    {
      id: 'personal', label: 'No spaces, name or email', test: (p, ctx = {}) => {
        if (!p || /\s/.test(p)) return false
        const lower = p.toLowerCase()
        const local = (ctx.email || '').split('@')[0].toLowerCase()
        const first = (ctx.name || '').trim().split(' ')[0].toLowerCase()
        return !((local.length >= 3 && lower.includes(local)) || (first.length >= 3 && lower.includes(first)))
      },
    },
  ]

  function passwordReport(pw, ctx) {
    const results = passwordRules.map((r) => ({ id: r.id, label: r.label, met: r.test(pw, ctx) }))
    const met = results.filter((r) => r.met).length
    // 0–4 score for the meter: all rules + length bonus = strongest
    let score = 0
    if (pw) score = met <= 2 ? 1 : met <= 4 ? 2 : met === 5 ? 3 : pw.length >= 12 ? 4 : 3
    return { results, ok: met === passwordRules.length, score }
  }

  const scoreLabel = ['', 'Weak', 'Fair', 'Good', 'Strong']

  return { LIMITS, name, email, passwordReport, passwordRules, scoreLabel }
})()

// Small helpers shared by the auth pages
window.FormUI = {
  setError(input, message) {
    const field = input.closest('.field')
    const box = field.querySelector('.field-error')
    field.classList.toggle('invalid', !!message)
    input.setAttribute('aria-invalid', message ? 'true' : 'false')
    if (box) box.textContent = message || ''
  },
  setLoading(btn, loading, text) {
    btn.disabled = loading
    btn.dataset.label ??= btn.textContent
    btn.innerHTML = loading ? `<span class="spinner" aria-hidden="true"></span>${text}` : btn.dataset.label
  },
  wirePasswordToggles(root = document) {
    root.querySelectorAll('.toggle-pw').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.getAttribute('aria-controls'))
        const show = input.type === 'password'
        input.type = show ? 'text' : 'password'
        btn.textContent = show ? 'Hide' : 'Show'
        btn.setAttribute('aria-pressed', String(show))
        input.focus()
      })
    })
  },
  wireCapsLock(input, warning) {
    const check = (e) => { if (e.getModifierState) warning.hidden = !e.getModifierState('CapsLock') }
    input.addEventListener('keydown', check)
    input.addEventListener('keyup', check)
    input.addEventListener('blur', () => { warning.hidden = true })
  },
  // Already logged in? Skip the auth page.
  async redirectIfLoggedIn() {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'same-origin' })
      const data = await res.json()
      if (data.user) location.replace('/')
    } catch { /* offline – just show the form */ }
  },
  async postJSON(url, body) {
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    let data = {}
    try { data = await res.json() } catch { /* non-JSON error page */ }
    return { res, data }
  },
}
