/**
 * @file auth-state.service.js
 * @module services/authStateService
 * @description Short-lived auth state in Redis: email codes (OTPs), password-reset tokens and
 * failed-login counters. Emails are hashed in key names and every key expires on its own.
 */

const crypto = require('crypto');
const AppError = require('../errors/app-error');
const {
  OTP_SECRET,
  OTP_TTL_SECONDS,
  OTP_MAX_ATTEMPTS,
  RESET_TOKEN_TTL_SECONDS,
  LOGIN_MAX_ATTEMPTS,
  LOGIN_LOCK_SECONDS,
} = require('../config/auth.config');
const { redisKeyPrefix, sendRedisCommand } = require('../config/redis.config');
const { generateSecureToken, hashToken } = require('../helpers/token.helper');

/** Client-facing OTP purposes; a code issued for one purpose never works for another. */
const OTP_PURPOSE = Object.freeze({ VERIFY_EMAIL: 'verify-email', RESET_PASSWORD: 'reset-password' });

const key = (kind, email) => `${redisKeyPrefix}:auth:${kind}:${hashToken(email)}`;

const otpDigest = (purpose, email, code) =>
  crypto.createHmac('sha256', OTP_SECRET).update(`${purpose}\n${email}\n${code}`).digest('hex');

const run = async (...command) => {
  try {
    return await sendRedisCommand(...command);
  } catch {
    throw new AppError('Authentication service temporarily unavailable. Please try again.', 503);
  }
};

// Returns 1 = correct (code consumed), 0 = wrong, -1 = no code. Too many wrong guesses burn the code.
const CONSUME_OTP = `
local stored = redis.call('GET', KEYS[1])
if not stored then return -1 end
if stored == ARGV[1] then redis.call('DEL', KEYS[1], KEYS[2]) return 1 end
local tries = redis.call('INCR', KEYS[2])
if tries == 1 then redis.call('EXPIRE', KEYS[2], ARGV[2]) end
if tries >= tonumber(ARGV[3]) then redis.call('DEL', KEYS[1], KEYS[2]) end
return 0`;

// Returns the stored user id when the token matches; deletes it when ARGV[2] == '1'.
const CHECK_RESET = `
local stored = redis.call('GET', KEYS[1])
if not stored then return false end
local sep = string.find(stored, ':', 1, true)
if string.sub(stored, 1, sep - 1) ~= ARGV[1] then return false end
if ARGV[2] == '1' then redis.call('DEL', KEYS[1]) end
return string.sub(stored, sep + 1)`;

const INCR_WITH_TTL =
  "local n = redis.call('INCR', KEYS[1]) if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end return n";

/* ------------------------------ Email codes ------------------------------ */

/** Stores a new code (replacing any earlier one) and resets its wrong-guess counter. */
const saveOtp = (purpose, email, code) =>
  Promise.all([
    run('SET', key(`otp:${purpose}`, email), otpDigest(purpose, email, code), 'EX', String(OTP_TTL_SECONDS)),
    run('DEL', key(`otp-tries:${purpose}`, email)),
  ]);

const discardOtp = (purpose, email) => run('DEL', key(`otp:${purpose}`, email));

/** True when the code is correct; a correct code works once. */
const consumeOtp = async (purpose, email, code) =>
  (await run(
    'EVAL',
    CONSUME_OTP,
    '2',
    key(`otp:${purpose}`, email),
    key(`otp-tries:${purpose}`, email),
    otpDigest(purpose, email, code),
    String(OTP_TTL_SECONDS),
    String(OTP_MAX_ATTEMPTS)
  )) === 1;

/* --------------------------- Password reset token -------------------------- */

/** Issues the one-time token that authorizes choosing a new password. */
const issueResetToken = async (email, userId) => {
  const token = generateSecureToken();
  await run('SET', key('reset', email), `${hashToken(token)}:${userId}`, 'EX', String(RESET_TOKEN_TTL_SECONDS));
  return token;
};

const checkReset = (email, token, consume) =>
  typeof token === 'string' && token
    ? run('EVAL', CHECK_RESET, '1', key('reset', email), hashToken(token), consume ? '1' : '0')
    : null;

/** Returns the userId the token was issued for, without using it up; null when invalid. */
const peekResetToken = (email, token) => checkReset(email, token, false);

/** Returns the userId and burns the token (one use); null when invalid or already used. */
const consumeResetToken = (email, token) => checkReset(email, token, true);

/* ------------------------------ Login attempts ----------------------------- */

const isLoginLocked = async (email) =>
  Number(await run('GET', key('login-fails', email))) >= LOGIN_MAX_ATTEMPTS;

const recordFailedLogin = (email) =>
  run('EVAL', INCR_WITH_TTL, '1', key('login-fails', email), String(LOGIN_LOCK_SECONDS));

const clearFailedLogins = (email) => run('DEL', key('login-fails', email));

/** Removes every auth key for an email (account deletion). */
/* ----------------------------- Recovery appeals ---------------------------- */

/** Counts an appeal and returns how many this account has made in the last day. */
const countAppeal = async (email) =>
  Number(await run('EVAL', INCR_WITH_TTL, '1', key('appeals', email), String(24 * 60 * 60)));

// For an attempt the AI service never looked at.
const refundAppeal = (email) => run('DECR', key('appeals', email));

const clearAuthState = (email) =>
  run(
    'DEL',
    key('login-fails', email),
    key('reset', email),
    key('appeals', email),
    ...Object.values(OTP_PURPOSE).flatMap((p) => [key(`otp:${p}`, email), key(`otp-tries:${p}`, email)])
  );

module.exports = {
  OTP_PURPOSE,
  saveOtp,
  discardOtp,
  consumeOtp,
  issueResetToken,
  peekResetToken,
  consumeResetToken,
  isLoginLocked,
  recordFailedLogin,
  clearFailedLogins,
  countAppeal,
  refundAppeal,
  clearAuthState,
};
