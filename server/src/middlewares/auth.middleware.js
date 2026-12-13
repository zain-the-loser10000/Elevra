/**
 * @file auth.middleware.js
 * @module middlewares/authMiddleware
 * @description Session authentication (`protect`) and the auth rate limiters.
 */

const AppError = require('../errors/app-error');
const User = require('../models/user.schema');
const { createLimiter } = require('../helpers/rate-limit.helper');
const { getSessionToken, clearSessionCookie } = require('../helpers/session.helper');
const { assertActiveAccess } = require('../services/creation-limit.service');
const { readSession } = require('../services/session.service');

/** Only the fields downstream handlers read from req.user. */
const SESSION_FIELDS =
  'fullName email isEmailVerified isActive deletedAt subscriptionPlan subscriptionStatus';

/**
 * Resolves the session token (Bearer header or cookie) to the signed-in user.
 * Sets req.user = { userId, sessionId, fullName, email, isEmailVerified, subscriptionPlan, subscriptionStatus }.
 */
const protect = async (req, res, next) => {
  try {
    const token = getSessionToken(req);
    if (!token) return next(new AppError('Authentication required. Please log in.', 401));

    const userId = await readSession(token);
    const user = userId && (await User.findById(userId).select(SESSION_FIELDS).lean());
    if (!user || user.deletedAt) {
      clearSessionCookie(res);
      return next(new AppError('Your session has expired. Please log in again.', 401));
    }
    if (!user.isActive) return next(new AppError('This account is deactivated.', 403));

    req.user = {
      userId,
      sessionId: token,
      fullName: user.fullName,
      email: user.email,
      isEmailVerified: user.isEmailVerified,
      subscriptionPlan: user.subscriptionPlan,
      subscriptionStatus: user.subscriptionStatus,
    };
    return next();
  } catch (error) {
    return next(error);
  }
};

/** Blocks changes once the free trial or the paid plan has ended. Reading and deleting stay open. */
const requireAccess = async (req, res, next) => {
  await assertActiveAccess(req.user.userId);
  next();
};

module.exports = {
  protect,
  requireAccess,
  /** Sign-up, login and password changes: 15 per 15 minutes per IP. */
  authLimiter: createLimiter('auth', 15, 'Too many attempts. Please try again in 15 minutes.'),
  /** Sending email codes: 3 per 15 minutes per IP. */
  otpSendLimiter: createLimiter('otp-send', 3, 'Too many code requests. Please try again in 15 minutes.'),
  /** Checking email codes: 10 per 15 minutes per IP (each code also dies after 5 wrong guesses). */
  otpVerifyLimiter: createLimiter('otp-verify', 10, 'Too many verification attempts. Please try again later.'),
  /** Paid Gemini calls: 20 per 15 minutes per signed-in user (use after protect). */
  aiLimiter: createLimiter('ai', 20, 'Too many AI requests. Please try again in a few minutes.', (req) => req.user.userId),
};
