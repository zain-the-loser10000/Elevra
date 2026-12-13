/**
 * @file email.util.js
 * @module utils/email.util
 * @description Nodemailer transport and branded, email-client-safe templates for Elevra transactional mail.
 */

const path = require('path');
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

/** The app's palette (client/src/styles/Themes.jsx). */
const BRAND = {
  green: '#014E31',
  teal: '#127F7A',
  plum: '#7E5AA0',
  gold: '#F9C034',
  cream: '#FDEF94',
  creamSoft: '#FFFBE0',
  page: '#EAF5EC',
  ink: '#0A2619',
  muted: '#5F7568',
  line: '#E1ECE4',
};

/** Sent with every mail and shown by its content id, so it needs no hosted image. */
const LOGO = {
  filename: 'elevra.png',
  path: path.join(__dirname, '../assets/logo.png'),
  cid: 'elevra-logo',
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
      attachments: [LOGO],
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
            <td align="center" style="background-color:${BRAND.green};background-image:linear-gradient(135deg, ${BRAND.plum}, ${BRAND.teal} 55%, ${BRAND.green});padding:32px 40px 28px;">
              <img src="cid:${LOGO.cid}" width="72" height="72" alt="Elevra" style="display:block;border:0;width:72px;height:72px;" />
              <div style="margin-top:12px;font-family:${FONT_SERIF};font-size:28px;letter-spacing:3px;color:#ffffff;">Elevra</div>
              <div style="margin-top:8px;font-family:${FONT_SANS};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${BRAND.cream};">Rise, one day at a time</div>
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
        <td align="center" style="background-color:${BRAND.creamSoft};border:1px solid ${BRAND.gold};border-radius:12px;padding:28px 16px;">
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

const formatMoment = (date, withTime) =>
  date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(withTime && { hour: 'numeric', minute: '2-digit', hour12: true }),
    timeZone: process.env.REMINDER_TIMEZONE || 'Asia/Karachi',
  });

/** A notice about the account: a heading, paragraphs, one of them highlighted, and a warning. */
const sendAccountNotice = (
  toEmail,
  fullName,
  { subject, heading, preheader, paragraphs, highlight, warning }
) => {
  const name = fullName?.trim() || 'there';
  const paragraph = (text, color = BRAND.muted) =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.7;color:${color};">${escapeHtml(text)}</p>`;

  const content = `
    <h1 style="margin:0 0 16px;font-family:${FONT_SERIF};font-size:26px;font-weight:normal;line-height:1.3;color:${BRAND.green};">
      ${heading}
    </h1>
    ${paragraph(`Hi ${name},`, BRAND.ink)}
    ${paragraphs.map((text) => paragraph(text)).join('')}
    ${
      highlight
        ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:16px;">
      <tr><td style="background-color:${BRAND.creamSoft};border:1px solid ${BRAND.gold};border-radius:12px;padding:18px 20px;font-size:14px;line-height:1.7;color:${BRAND.ink};">${escapeHtml(highlight)}</td></tr>
    </table>`
        : ''
    }
    <p style="margin:12px 0 0;font-size:14px;line-height:1.7;color:${BRAND.muted};">${escapeHtml(warning)}</p>
  `;

  const text = [
    `Hi ${name},`,
    ...paragraphs.flatMap((line) => ['', line]),
    ...(highlight ? ['', highlight] : []),
    '',
    warning,
    '— Elevra · Rise, one day at a time',
  ].join('\n');

  return exports.sendEmail({
    to: toEmail,
    subject,
    html: exports.getEmailTemplate(content, heading, preheader),
    text,
  });
};

/**
 * Says goodbye after an account is deleted: what happens to the data and billing, and how long the
 * account can still be recovered.
 *
 * @param {{ canceledPlan: boolean, recoverUntil: Date }} details
 */
exports.sendAccountDeletedEmail = (
  toEmail,
  fullName,
  { canceledPlan, recoverUntil }
) => {
  const until = formatMoment(recoverUntil);
  return sendAccountNotice(toEmail, fullName, {
    subject: 'Your Elevra account has been deleted',
    heading: 'Your account has been deleted',
    preheader: `You can recover it until ${until}.`,
    paragraphs: [
      'As you asked, we have deleted your Elevra account. Your goals, habits, tasks, journal entries and insights are hidden and you will not get reminders any more.',
      ...(canceledPlan
        ? [
            'Your subscription will not renew, so you will not be charged again. Payments already made are not refunded automatically.',
          ]
        : []),
      'Thank you for letting Elevra be part of your days. The progress you made still belongs to you.',
    ],
    highlight: `Changed your mind? Open the app before ${until} and appeal to recover your account. We check a video selfie against your government ID, then everything comes back as you left it. After that date it is erased for good.`,
    warning: `Didn't delete your account? Change your password with "Forgot password" and write to us at ${SUPPORT_EMAIL}.`,
  });
};

/** Sent when an appeal passes, so the real owner can stop one they did not make. */
exports.sendAppealApprovedEmail = (toEmail, fullName, recoverAt) => {
  const when = formatMoment(recoverAt, true);
  return sendAccountNotice(toEmail, fullName, {
    subject: 'Your Elevra recovery appeal was approved',
    heading: 'Your appeal was approved',
    preheader: `Your account returns on ${when}.`,
    paragraphs: [
      'Your identity check passed. For your security there is a 24 hour wait before the account is restored.',
      'Your ID photo and video were used only for this check and were not saved by Elevra.',
    ],
    highlight: `Your account will be restored on ${when}. Log in after that.`,
    warning: `Wasn't you? Reset your password with "Forgot password" before then. That cancels the recovery. Then write to us at ${SUPPORT_EMAIL}.`,
  });
};

exports.sendAccountRestoredEmail = (toEmail, fullName) =>
  sendAccountNotice(toEmail, fullName, {
    subject: 'Your Elevra account is back',
    heading: 'Your account is back',
    preheader: 'Log in to pick up where you left off.',
    paragraphs: [
      'Your account has been restored with your goals, habits, tasks, journal entries and insights. Log in to pick up where you left off.',
      'A subscription you had does not start renewing again by itself. You can turn it back on from the Subscription screen.',
    ],
    warning: `Wasn't you? Change your password with "Forgot password" and write to us at ${SUPPORT_EMAIL}.`,
  });
