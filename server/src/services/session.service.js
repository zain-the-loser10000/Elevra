/**
 * @file session.service.js
 * @module services/sessionService
 * @description Login sessions in Redis: one active session per user, sliding expiry.
 *
 * Session id (token) = 24-hex user id + 32-hex random part (64 hex chars).
 * Redis keeps only its SHA-256 under `<prefix>:session:<userId>`, so a Redis leak exposes no usable token,
 * and a new login replaces the previous session automatically.
 */

const AppError = require('../errors/app-error');
const { SESSION_TTL_SECONDS } = require('../config/auth.config');
const { redisKeyPrefix, sendRedisCommand } = require('../config/redis.config');
const { generateSecureToken, hashToken } = require('../helpers/token.helper');

const TOKEN_PATTERN = /^([a-f\d]{24})[a-f\d]{32}$/;
const keyFor = (userId) => `${redisKeyPrefix}:session:${userId}`;

// Renews the TTL only when the stored digest matches, in one round trip.
const TOUCH_IF_MATCH =
  "if redis.call('GET', KEYS[1]) == ARGV[1] then redis.call('EXPIRE', KEYS[1], ARGV[2]) return 1 end return 0";
const DELETE_IF_MATCH =
  "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0";

const run = async (...command) => {
  try {
    return await sendRedisCommand(...command);
  } catch {
    throw new AppError('Session service temporarily unavailable. Please try again.', 503);
  }
};

/** Starts a session (replacing any previous one) and returns its token. */
const createSession = async (userId) => {
  const id = String(userId);
  const token = `${id}${generateSecureToken(16)}`;
  await run('SET', keyFor(id), hashToken(token), 'EX', String(SESSION_TTL_SECONDS));
  return token;
};

/** Returns the session's userId and extends it, or null when the token is unknown, expired or replaced. */
const readSession = async (token) => {
  const match = typeof token === 'string' && TOKEN_PATTERN.exec(token);
  if (!match) return null;
  const userId = match[1];
  const valid = await run('EVAL', TOUCH_IF_MATCH, '1', keyFor(userId), hashToken(token), String(SESSION_TTL_SECONDS));
  return valid === 1 ? userId : null;
};

/** Ends this session only (logout); a newer session of the same user is left alone. */
const revokeSession = async (token) => {
  const match = typeof token === 'string' && TOKEN_PATTERN.exec(token);
  if (match) await run('EVAL', DELETE_IF_MATCH, '1', keyFor(match[1]), hashToken(token));
};

/** Ends the user's session wherever it is (password reset, account deletion). */
const revokeUserSessions = (userId) => run('DEL', keyFor(String(userId)));

module.exports = { createSession, readSession, revokeSession, revokeUserSessions };
