/**
 * @file security.middleware.js
 * @module middlewares/securityMiddleware
 * @description Helmet, CORS, HPP and API rate/speed limiting for the Elevra backend.
 */

const rateLimit = require('express-rate-limit');
const slowDown = require('express-slow-down');
const helmet = require('helmet');
const hpp = require('hpp');
const cors = require('cors');
const AppError = require('../errors/app-error');

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const IS_DEVELOPMENT = process.env.NODE_ENV === 'development';

/** Parsed once at startup instead of on every request. */
const ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);

const isVercelOrigin = (origin) => {
  try {
    return new URL(origin).hostname.endsWith('.vercel.app');
  } catch {
    return false;
  }
};

/**
 * Requests without an Origin header (the mobile app, Postman, server-to-server)
 * are always allowed. Browser origins must be listed in ALLOWED_ORIGINS or be a
 * Vercel deployment; any origin is accepted in development.
 */
const corsMiddleware = cors({
  origin: (origin, callback) => {
    if (
      !origin ||
      IS_DEVELOPMENT ||
      ALLOWED_ORIGINS.has(origin) ||
      isVercelOrigin(origin)
    ) {
      return callback(null, true);
    }
    console.warn(
      `⚠️ CORS: Blocked request from unauthorized origin: ${origin}`
    );
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'Accept',
  ],
  credentials: true,
  optionsSuccessStatus: 200,
});

/** Polar webhooks and scheduled jobs come from shared IPs and are authenticated; never throttle them. */
const skipWebhooks = (req) =>
  req.path.startsWith('/v1/webhook') || req.path.startsWith('/v1/cron');

const apiLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipWebhooks,
  handler: (req, res, next) =>
    next(
      new AppError(
        'Too many requests from this IP, please try again after 15 minutes.',
        429
      )
    ),
});

const speedLimiter = slowDown({
  windowMs: FIFTEEN_MINUTES,
  delayAfter: 50,
  delayMs: (hits) => (hits - 50) * 500,
  maxDelayMs: 3000,
  skip: skipWebhooks,
});

const applySecurityMiddleware = (app) => {
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      crossOriginOpenerPolicy: { policy: 'unsafe-none' },
    }),
    corsMiddleware,
    hpp()
  );
  app.use('/api', speedLimiter, apiLimiter);
};

module.exports = { applySecurityMiddleware };
