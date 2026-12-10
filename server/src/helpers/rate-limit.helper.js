/**
 * @file rate-limit.helper.js
 * @module helpers/rateLimitHelper
 * @description Rate limiters whose counters live in Redis, so the limit holds across every
 * serverless instance (an in-memory counter would reset per instance on Vercel).
 */

const { rateLimit } = require('express-rate-limit');
const { RedisStore } = require('rate-limit-redis');
const AppError = require('../errors/app-error');
const { redisEnabled, redisKeyPrefix, sendRedisCommand } = require('../config/redis.config');

const FIFTEEN_MINUTES = 15 * 60 * 1000;

/**
 * @param {string} scope  Counter namespace, e.g. 'login'.
 * @param {number} limit  Requests allowed per 15 minutes.
 * @param {string} message
 * @param {(req) => string} [keyGenerator] Defaults to the client IP.
 */
const createLimiter = (scope, limit, message, keyGenerator) => {
  const limiter = rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    ...(keyGenerator && { keyGenerator }),
    handler: (req, res, next) => next(new AppError(message, 429)),
    ...(redisEnabled && {
      store: new RedisStore({
        sendCommand: (...args) => sendRedisCommand(...args),
        prefix: `${redisKeyPrefix}:rate-limit:${scope}:`,
      }),
    }),
  });

  // A Redis outage surfaces as a clean 503 instead of a 500.
  return (req, res, next) =>
    limiter(req, res, (error) =>
      next(
        error && !(error instanceof AppError)
          ? new AppError('Service temporarily unavailable. Please try again.', 503)
          : error
      )
    );
};

module.exports = { createLimiter };
