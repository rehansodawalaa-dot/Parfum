const nodemailer = require('nodemailer');

/**
 * Returns a configured nodemailer transporter.
 * Uses Brevo (formerly Sendinblue) SMTP by default.
 * Set BREVO_SMTP_USER and BREVO_SMTP_KEY in your .env to enable.
 * Falls back gracefully if env vars are missing.
 */
function createTransporter() {
  const user = process.env.BREVO_SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.BREVO_SMTP_KEY  || process.env.EMAIL_PASS;
  const host = process.env.EMAIL_HOST || 'smtp-relay.brevo.com';
  const port = Number(process.env.EMAIL_PORT) || 587;

  if (!user || !pass) {
    console.warn('[Mailer] BREVO_SMTP_USER / BREVO_SMTP_KEY not set — emails will not be sent.');
    return null;
  }
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

/**
 * Send an email. Silently logs errors so a mail failure never crashes the server.
 * Resolves to false when email is not configured (so callers can skip cleanly).
 * @param {{ to: string, subject: string, html: string, text?: string }} opts
 */
async function sendMail({ to, subject, html, text }) {
  if (!to) return false;
  const transporter = createTransporter();
  if (!transporter) return false;
  const fromName  = process.env.EMAIL_FROM_NAME  || 'J Raph Streach';
  const fromEmail = process.env.EMAIL_FROM_ADDRESS || process.env.BREVO_SMTP_USER || process.env.EMAIL_USER;
  try {
    await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to,
      subject,
      text: text || subject,
      html,
    });
    console.log(`[Mailer] Email sent to ${to} — "${subject}"`);
    return true;
  } catch (err) {
    console.error('[Mailer] Failed to send email:', err.message);
    return false;
  }
}

module.exports = { sendMail };
