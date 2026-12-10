/**
 * @file email.util.js
 * @module utils/email.util
 * @description Nodemailer transport and branded, email-client-safe templates for Elevra transactional mail.
 */

const nodemailer = require('nodemailer');

const REQUIRED_ENV = ['EMAIL_HOST', 'EMAIL_PORT', 'EMAIL_USER', 'EMAIL_PASS', 'EMAIL_FROM'];
const missing = REQUIRED_ENV.find((name) => !process.env[name]);
if (missing) {
  throw new Error(`💥 Deployment Interruption: Missing critical mail variable [${missing}]`);
}

const mailPort = Number.parseInt(process.env.EMAIL_PORT, 10);
const SUPPORT_EMAIL = process.env.EMAIL_USER;
const { OTP_TTL_SECONDS } = require('../config/auth.config');

/** Human-readable OTP lifetime, e.g. "2 minutes" or "90 seconds". */
const OTP_TTL_LABEL =
  OTP_TTL_SECONDS % 60 === 0
    ? `${OTP_TTL_SECONDS / 60} minute${OTP_TTL_SECONDS === 60 ? '' : 's'}`
    : `${OTP_TTL_SECONDS} seconds`;

/** Elevra brand palette (matches the North Star logo). */
const BRAND = {
  green: '#0B3D2E',
  greenSoft: '#0E4636',
  gold: '#D9A94E',
  goldLight: '#F6DC9A',
  cream: '#F6F1E7',
  page: '#F3F1EC',
  ink: '#1F2A26',
  muted: '#5F6B66',
  line: '#E6E1D6',
};

const FONT_SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const FONT_SERIF = "Georgia, 'Times New Roman', serif";
const FONT_MONO = "'SFMono-Regular', Menlo, Consolas, 'Courier New', monospace";

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: mailPort,
  secure: mailPort === 465, // Direct TLS on 465, STARTTLS otherwise
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  tls: { rejectUnauthorized: true },
});

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);

/**
 * Sends one transactional email. Returns true on success, false on failure.
 * Pass `text` for a proper plain-text alternative (used by clients that block HTML).
 */
exports.sendEmail = async ({ to, subject, html, text }) => {
  try {
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: to.trim(),
      subject,
      html,
      text,
    });
    console.log(`📡 Email sent | To: [${to}] | MsgId: [${info.messageId}]`);
    return true;
  } catch (error) {
    console.error(`💥 Mail Dispatch Failure [To: ${to}]:`, error.message);
    return false;
  }
};

/**
 * Wraps body HTML in the branded Elevra frame.
 * Table layout + inline styles so it renders consistently in Gmail, Outlook and Apple Mail.
 *
 * @param {string} content  Trusted body HTML (escape any user input before passing it in).
 * @param {string} title    Document title.
 * @param {string} preheader Short preview text shown next to the subject in the inbox.
 */
exports.getEmailTemplate = (content, title = 'Elevra', preheader = '') => `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="color-scheme" content="light only" />
  <meta name="supported-color-schemes" content="light only" />
  <title>${escapeHtml(title)}</title>
  <style>
    @media only screen and (max-width: 620px) {
      .px { padding-left: 24px !important; padding-right: 24px !important; }
      .otp { font-size: 30px !important; letter-spacing: 8px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${BRAND.page};-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(preheader)}&#8203;</div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${BRAND.page};">
    <tr>
      <td align="center" style="padding:40px 16px;">

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid ${BRAND.line};">

          <!-- Header -->
          <tr>
            <td align="center" style="background-color:${BRAND.green};padding:36px 40px 32px;">
              <div style="font-size:30px;line-height:1;color:${BRAND.goldLight};">&#10022;</div>
              <div style="margin-top:10px;font-family:${FONT_SERIF};font-size:28px;letter-spacing:3px;color:#ffffff;">Elevra</div>
              <div style="margin-top:8px;font-family:${FONT_SANS};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${BRAND.gold};">Rise, one day at a time</div>
            </td>
          </tr>
          <tr><td style="height:4px;line-height:4px;font-size:0;background-color:${BRAND.gold};">&nbsp;</td></tr>

          <!-- Body -->
          <tr>
            <td class="px" style="padding:44px 48px 36px;font-family:${FONT_SANS};color:${BRAND.ink};">
              ${content}
            </td>
          </tr>

          <!-- Support -->
          <tr>
            <td class="px" style="padding:0 48px 40px;font-family:${FONT_SANS};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid ${BRAND.line};">
                <tr>
                  <td style="padding-top:24px;font-size:13px;line-height:1.6;color:${BRAND.muted};">
                    Need help? Reply to this email or write to
                    <a href="mailto:${SUPPORT_EMAIL}" style="color:${BRAND.green};font-weight:600;text-decoration:underline;">${SUPPORT_EMAIL}</a>.
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>

        <!-- Footer -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
          <tr>
            <td align="center" style="padding:24px 24px 0;font-family:${FONT_SANS};font-size:12px;line-height:1.6;color:${BRAND.muted};">
              You received this email because of activity on your Elevra account.<br />
              &copy; ${new Date().getFullYear()} Elevra. All rights reserved.
            </td>
          </tr>
        </table>

      </td>
    </tr>
  </table>
</body>
</html>`;

/** Wording for each kind of code email. */
const OTP_EMAILS = {
  'verify-email': {
    subject: 'Your Elevra verification code',
    heading: 'Verify your email',
    intro: 'Use the code below to confirm your email address and continue your Elevra journey.',
    label: 'Your verification code',
  },
  'reset-password': {
    subject: 'Reset your Elevra password',
    heading: 'Reset your password',
    intro: 'Use the code below to choose a new password for your Elevra account.',
    label: 'Your password reset code',
  },
};

/**
 * Sends a one-time code email.
 *
 * @param {'verify-email'|'reset-password'} purpose
 */
const sendOtpEmail = async (purpose, toEmail, fullName, otp) => {
  const copy = OTP_EMAILS[purpose];
  const name = escapeHtml(fullName?.trim() || 'there');
  const code = escapeHtml(otp);
  const minutes = OTP_TTL_LABEL;

  const content = `
    <h1 style="margin:0 0 16px;font-family:${FONT_SERIF};font-size:26px;font-weight:normal;line-height:1.3;color:${BRAND.green};">
      ${copy.heading}
    </h1>
    <p style="margin:0 0 12px;font-size:16px;line-height:1.7;color:${BRAND.ink};">Hi ${name},</p>
    <p style="margin:0 0 28px;font-size:16px;line-height:1.7;color:${BRAND.muted};">${copy.intro}</p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td align="center" style="background-color:${BRAND.cream};border:1px solid ${BRAND.goldLight};border-radius:12px;padding:28px 16px;">
          <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${BRAND.muted};">${copy.label}</div>
          <div class="otp" style="margin-top:12px;font-family:${FONT_MONO};font-size:36px;font-weight:700;letter-spacing:12px;color:${BRAND.green};">${code}</div>
          <div style="margin-top:12px;font-size:13px;color:${BRAND.muted};">Expires in <strong style="color:${BRAND.ink};">${minutes}</strong> &middot; Case-sensitive</div>
        </td>
      </tr>
    </table>

    <p style="margin:28px 0 0;font-size:14px;line-height:1.7;color:${BRAND.muted};">
      Didn&rsquo;t request this? You can safely ignore this email &mdash; your account stays secure. Never share this code with anyone, including Elevra support.
    </p>
  `;

  const text = [
    `Hi ${fullName?.trim() || 'there'},`,
    '',
    `${copy.label}: ${otp}`,
    `It expires in ${minutes} and is case-sensitive.`,
    '',
    "Didn't request this? You can safely ignore this email. Never share this code with anyone.",
    '',
    `Need help? ${SUPPORT_EMAIL}`,
    '— Elevra · Rise, one day at a time',
  ].join('\n');

  return exports.sendEmail({
    to: toEmail,
    subject: copy.subject,
    html: exports.getEmailTemplate(content, copy.heading, `${copy.label} is ${otp}. It expires in ${minutes}.`),
    text,
  });
};

exports.sendOtpEmail = sendOtpEmail;
