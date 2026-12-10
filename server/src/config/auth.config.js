/**
 * @file auth.config.js
 * @module config/authConfig
 * @description Authentication lifetimes and limits, read and validated once at startup.
 */

const readPositiveNumber = (name, fallback) => {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${name} must be a positive number.`);
  }
  return value;
};

const secret = process.env.OTP_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) {
  throw new Error('OTP_SECRET must be set and contain at least 32 characters.');
}

module.exports = Object.freeze({
  /** HMAC key for OTP digests. */
  OTP_SECRET: secret,
  /** Login session lifetime; sliding (renewed on every authenticated request). Default 30 days. */
  SESSION_TTL_SECONDS: Math.floor(
    readPositiveNumber('SESSION_TTL_MS', 30 * 24 * 60 * 60 * 1000) / 1000
  ),
  /** Email code lifetime. Default 2 minutes; always a whole number of seconds. */
  OTP_TTL_SECONDS: Math.max(
    1,
    Math.round(readPositiveNumber('OTP_TTL_MINUTES', 2) * 60)
  ),
  /** Wrong guesses allowed before a code is thrown away. */
  OTP_MAX_ATTEMPTS: 5,
  /** Time to choose a new password after verifying a reset code. */
  RESET_TOKEN_TTL_SECONDS: 10 * 60,
  /** Failed logins per email before it is locked for LOGIN_LOCK_SECONDS. */
  LOGIN_MAX_ATTEMPTS: 5,
  LOGIN_LOCK_SECONDS: 15 * 60,
  /** Days of free trial a new account gets. */
  TRIAL_DAYS: 15,
});
