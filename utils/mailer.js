// Sends email through SMTP when it's configured in .env.
// Without SMTP settings (local development) the message is printed to the server console instead.
const nodemailer = require('nodemailer')

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env
const isProd = process.env.NODE_ENV === 'production'

const transporter = SMTP_HOST
  ? nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT) || 587,
      secure: Number(SMTP_PORT) === 465,
      auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
    })
  : null

async function sendMail({ to, subject, text, html }) {
  if (!transporter) {
    if (isProd) {
      console.error('[mail] SMTP is not configured – email to', to, 'was NOT sent')
    } else {
      console.log(`\n[mail] SMTP not configured – printing email instead\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`)
    }
    return
  }
  await transporter.sendMail({ from: MAIL_FROM || SMTP_USER, to, subject, text, html })
}

module.exports = { sendMail }
