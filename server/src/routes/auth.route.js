/**
 * @file auth.route.js
 * @module routes/authRoutes
 * @description Authentication endpoints, mounted at /api/v1/auth.
 */

const express = require('express');
const authController = require('../controllers/auth.controller');
const {
  protect,
  authLimiter,
  otpSendLimiter,
  otpVerifyLimiter,
} = require('../middlewares/auth.middleware');

const router = express.Router();

// Account
router.post('/register', authLimiter, authController.register);
router.post('/login', authLimiter, authController.login);
router.post('/recovery-appeal', authLimiter, authController.appealRecovery);
router.post('/logout', protect, authController.logout);

// Email verification (signed in)
router.post(
  '/email-verification/send',
  protect,
  otpSendLimiter,
  authController.sendEmailVerification
);
router.post(
  '/email-verification/verify',
  protect,
  otpVerifyLimiter,
  authController.verifyEmail
);

// Passwords
router.patch(
  '/change-password',
  protect,
  authLimiter,
  authController.changePassword
);
router.post('/forgot-password', otpSendLimiter, authController.forgotPassword);
router.post(
  '/verify-reset-otp',
  otpVerifyLimiter,
  authController.verifyResetOtp
);
router.post('/reset-password', authLimiter, authController.resetPassword);

module.exports = router;
