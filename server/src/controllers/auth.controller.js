/**
 * @file auth.controller.js
 * @module controllers/authController
 * @description Sign-up, login, logout, email verification and password change/reset.
 * Sessions, codes, reset tokens and login counters all live in Redis.
 */

const User = require('../models/user.schema');
const AppError = require('../errors/app-error');
const {
  SESSION_TTL_SECONDS,
  OTP_TTL_SECONDS,
  RESET_TOKEN_TTL_SECONDS,
  TRIAL_DAYS,
} = require('../config/auth.config');
const { SUBSCRIPTION_PLAN, SUBSCRIPTION_STATUS } = require('../constants/subscription.constant');
const { normalizeEmail, isValidEmail } = require('../helpers/email.helper');
const { generateSecureToken } = require('../helpers/token.helper');
const {
  assertPasswordStrength,
  hashPassword,
  comparePassword,
  hashDifferentPassword,
} = require('../helpers/password.helper');
const { setSessionCookie, clearSessionCookie } = require('../helpers/session.helper');
const { USER_RESPONSE_FIELDS, formatUser } = require('../helpers/user-response.helper');
const { createSession, revokeSession, revokeUserSessions } = require('../services/session.service');
const {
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
} = require('../services/auth-state.service');
const { generateAlphanumericOTP } = require('../utils/otp.util');
const { sendOtpEmail, sendAppealApprovedEmail } = require('../utils/email.util');
const {
  recoveryDeadline,
  approveAppeal,
  restoreAccount,
} = require('../services/account.service');
const { checkIdentity } = require('../services/gemini.service');
const { rejectionReason, mediaType } = require('../helpers/identity.helper');
const {
  APPEALS_PER_DAY,
  ID_IMAGE_MAX_BYTES,
  SELFIE_VIDEO_MAX_BYTES,
} = require('../constants/account.constant');

const OTP_PATTERN = /^[0-9A-Za-z]{6}$/;
const NAME_MIN = 3;
const NAME_MAX = 80;

/** Compared against when the email is unknown, so a miss takes as long as a wrong password. */
const dummyHashPromise = hashPassword(generateSecureToken());

const badRequest = (message) => new AppError(message, 400);

const requireEmail = (value) => {
  const email = normalizeEmail(value);
  if (!isValidEmail(email)) throw badRequest('Please provide a valid email address.');
  return email;
};

const requireOtp = (value) => {
  const code = typeof value === 'string' ? value.trim() : '';
  if (!OTP_PATTERN.test(code)) throw badRequest('Please enter the 6-character code from your email.');
  return code;
};

const requirePasswordPair = (newPassword, confirmPassword) => {
  assertPasswordStrength(newPassword, 'New password');
  if (confirmPassword !== undefined && newPassword !== confirmPassword) {
    throw badRequest('New password and confirmation do not match.');
  }
};

/* -------------------------------------------------------------------------- */
/* Sign-up, login, logout                                                      */
/* -------------------------------------------------------------------------- */

/**
 * @route  POST /api/v1/auth/register
 * @body   { fullName, email, password, isTermCondition: true }
 */
exports.register = async (req, res, next) => {
  try {
    const { fullName, email: rawEmail, password, isTermCondition } = req.body ?? {};

    const name = typeof fullName === 'string' ? fullName.trim().replace(/\s+/g, ' ') : '';
    if (name.length < NAME_MIN || name.length > NAME_MAX) {
      throw badRequest(`Full name must be ${NAME_MIN}-${NAME_MAX} characters.`);
    }
    const email = requireEmail(rawEmail);
    assertPasswordStrength(password);
    if (isTermCondition !== true && isTermCondition !== 'true') {
      throw badRequest('Please accept the terms and conditions.');
    }

    if (await User.exists({ email })) {
      throw new AppError('An account with this email already exists.', 409);
    }

    const trialExpiresAt = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
    const user = await User.create({
      fullName: name,
      email,
      password: await hashPassword(password),
      isTermCondition: true,
      subscriptionPlan: SUBSCRIPTION_PLAN.FREE_TRIAL,
      subscriptionStatus: SUBSCRIPTION_STATUS.TRIALING,
      trialExpiresAt,
    });

    return res.status(201).json({
      success: true,
      message: 'Account created successfully. Please log in.',
      user: formatUser(user),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return next(new AppError('An account with this email already exists.', 409));
    }
    return next(error);
  }
};

/** The user whose email and password these are; otherwise throws, counting the failed attempt. */
const authenticate = async (body) => {
  const email = normalizeEmail(body?.email);
  const password = body?.password;
  if (!email || typeof password !== 'string' || !password) {
    throw badRequest('Please provide your email and password.');
  }

  if (await isLoginLocked(email)) {
    throw new AppError('Too many failed login attempts. Please try again in 15 minutes.', 429);
  }

  const user = await User.findOne({ email })
    .select(`${USER_RESPONSE_FIELDS} isActive deletedAt recoverAt +password`)
    .lean();
  const passwordOk = await comparePassword(password, user?.password ?? (await dummyHashPromise));

  if (!user || !passwordOk) {
    await recordFailedLogin(email);
    throw new AppError('Invalid email or password.', 401);
  }
  if (!user.isActive) throw new AppError('This account is deactivated.', 403);
  return user;
};

// An approved appeal whose wait is over counts even before the scheduled job has run.
const restoreDue = (user) => Boolean(user.recoverAt) && user.recoverAt <= new Date();

/** Past its window a deleted account is as good as gone, even before it is purged. */
const assertRecoverable = (user) => {
  if (!user.recoverAt && recoveryDeadline(user.deletedAt) <= new Date()) {
    throw new AppError('Invalid email or password.', 401);
  }
};

/**
 * @route  POST /api/v1/auth/login
 * @body   { email, password }
 * Starts a session (ending any earlier one) and returns its token. A deleted account answers
 * `ACCOUNT_DELETED` instead: it comes back only through a recovery appeal.
 */
exports.login = async (req, res, next) => {
  try {
    const user = await authenticate(req.body);
    const restored = Boolean(user.deletedAt) && restoreDue(user);

    if (restored) {
      await restoreAccount(user);
    } else if (user.deletedAt) {
      assertRecoverable(user);
      await clearFailedLogins(user.email);
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_DELETED',
        message: user.recoverAt
          ? 'Your appeal is approved. Your account is not restored yet.'
          : 'This account was deleted. You can appeal to recover it.',
        recoverUntil: recoveryDeadline(user.deletedAt),
        recoverAt: user.recoverAt ?? null,
      });
    }

    const [token] = await Promise.all([
      createSession(user._id),
      clearFailedLogins(user.email),
      User.updateOne({ _id: user._id }, { $set: { lastLogin: new Date() } }),
    ]);
    setSessionCookie(res, token);

    return res.status(200).json({
      success: true,
      message: restored ? 'Welcome back! Your account has been recovered.' : 'Login successful!',
      token,
      expiresIn: SESSION_TTL_SECONDS,
      user: formatUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  POST /api/v1/auth/recovery-appeal
 * @body   { email, password, consent: true, idImage, selfieVideo }  (media as base64)
 * Checks a government ID against a selfie video and the account's name. The media lives only as long
 * as this request: it is never written to disk, the database, Redis or a log.
 */
exports.appealRecovery = async (req, res, next) => {
  try {
    const user = await authenticate(req.body);
    if (!user.deletedAt) throw new AppError('This account is not deleted. Just log in.', 409);
    assertRecoverable(user);
    if (user.recoverAt) {
      return res.status(200).json({
        success: true,
        message: 'Your appeal is already approved.',
        recoverAt: user.recoverAt,
      });
    }

    const { consent, idImage, selfieVideo } = req.body;
    if (consent !== true) throw badRequest('Please agree to the identity check.');
    const idImageType = mediaType(idImage, ['image/jpeg', 'image/png'], ID_IMAGE_MAX_BYTES);
    if (!idImageType) throw badRequest('The ID photo could not be read. Please take it again.');
    if (!mediaType(selfieVideo, ['video/mp4'], SELFIE_VIDEO_MAX_BYTES)) {
      throw badRequest('The video could not be read. Please record it again.');
    }

    const attempts = await countAppeal(user.email);
    if (attempts > APPEALS_PER_DAY) {
      throw new AppError('Too many attempts. Please try again in 24 hours.', 429);
    }

    let seen;
    try {
      seen = await checkIdentity({ idImage, idImageType, selfieVideo });
    } catch (error) {
      await refundAppeal(user.email);
      throw error;
    }

    const reason = rejectionReason(seen, user.fullName);
    if (reason) {
      const left = APPEALS_PER_DAY - attempts;
      throw new AppError(
        `${reason} ${left ? `Attempts left today: ${left}.` : 'No attempts left today.'}`,
        422
      );
    }

    const recoverAt = await approveAppeal(user._id);
    await sendAppealApprovedEmail(user.email, user.fullName, recoverAt);

    return res.status(200).json({
      success: true,
      message: 'Appeal approved. Your account will be restored in 24 hours.',
      recoverAt,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  POST /api/v1/auth/logout
 */
exports.logout = async (req, res, next) => {
  try {
    await revokeSession(req.user.sessionId);
    clearSessionCookie(res);
    return res.status(200).json({ success: true, message: 'Logged out successfully.' });
  } catch (error) {
    return next(error);
  }
};

/* -------------------------------------------------------------------------- */
/* Email verification (signed-in user)                                         */
/* -------------------------------------------------------------------------- */

/**
 * @route  POST /api/v1/auth/email-verification/send
 * Emails a code to the signed-in user's own address.
 */
exports.sendEmailVerification = async (req, res, next) => {
  try {
    const { email, fullName, isEmailVerified } = req.user;
    if (isEmailVerified) throw new AppError('Your email is already verified.', 409);

    const code = generateAlphanumericOTP(6);
    await saveOtp(OTP_PURPOSE.VERIFY_EMAIL, email, code);

    if (!(await sendOtpEmail(OTP_PURPOSE.VERIFY_EMAIL, email, fullName, code))) {
      await discardOtp(OTP_PURPOSE.VERIFY_EMAIL, email);
      throw new AppError('We could not send the email. Please try again.', 503);
    }

    return res.status(200).json({
      success: true,
      message: 'A 6-character code has been sent to your email. Please check your spam folder too.',
      expiresIn: OTP_TTL_SECONDS,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  POST /api/v1/auth/email-verification/verify
 * @body   { otp }
 */
exports.verifyEmail = async (req, res, next) => {
  try {
    const code = requireOtp(req.body?.otp);
    const { userId, email, isEmailVerified } = req.user;
    if (isEmailVerified) {
      return res.status(200).json({ success: true, message: 'Your email is already verified.' });
    }

    if (!(await consumeOtp(OTP_PURPOSE.VERIFY_EMAIL, email, code))) {
      throw badRequest('Invalid or expired code.');
    }
    await User.updateOne({ _id: userId }, { $set: { isEmailVerified: true } });

    return res.status(200).json({ success: true, message: 'Email verified successfully!' });
  } catch (error) {
    return next(error);
  }
};

/* -------------------------------------------------------------------------- */
/* Passwords                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * @route  PATCH /api/v1/auth/change-password
 * @body   { currentPassword, newPassword, confirmPassword }
 */
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body ?? {};
    if (typeof currentPassword !== 'string' || !currentPassword) {
      throw badRequest('Please provide your current password.');
    }
    requirePasswordPair(newPassword, confirmPassword);

    const user = await User.findById(req.user.userId).select('+password').lean();
    if (!user) throw new AppError('Your session has expired. Please log in again.', 401);
    if (!(await comparePassword(currentPassword, user.password))) {
      throw badRequest('Your current password is incorrect.');
    }

    const password = await hashDifferentPassword(newPassword, user.password);
    await User.updateOne({ _id: user._id }, { $set: { password } });

    return res.status(200).json({ success: true, message: 'Password changed successfully.' });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  POST /api/v1/auth/forgot-password
 * @body   { email }
 * Same reply whether or not the account exists, so emails cannot be probed.
 */
exports.forgotPassword = async (req, res, next) => {
  try {
    const email = requireEmail(req.body?.email);
    const user = await User.findOne({ email }).select('fullName isActive').lean();

    if (user?.isActive) {
      const code = generateAlphanumericOTP(6);
      await saveOtp(OTP_PURPOSE.RESET_PASSWORD, email, code);
      if (!(await sendOtpEmail(OTP_PURPOSE.RESET_PASSWORD, email, user.fullName, code))) {
        await discardOtp(OTP_PURPOSE.RESET_PASSWORD, email);
        throw new AppError('We could not send the email. Please try again.', 503);
      }
    }

    return res.status(200).json({
      success: true,
      message: 'If an account exists for this email, a reset code has been sent.',
      expiresIn: OTP_TTL_SECONDS,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  POST /api/v1/auth/verify-reset-otp
 * @body   { email, otp }
 * Exchanges a correct code for a one-time reset token.
 */
exports.verifyResetOtp = async (req, res, next) => {
  try {
    const email = requireEmail(req.body?.email);
    const code = requireOtp(req.body?.otp);

    if (!(await consumeOtp(OTP_PURPOSE.RESET_PASSWORD, email, code))) {
      throw badRequest('Invalid or expired code.');
    }
    const user = await User.findOne({ email }).select('_id').lean();
    if (!user) throw badRequest('Invalid or expired code.');

    return res.status(200).json({
      success: true,
      message: 'Code verified. You can now choose a new password.',
      resetToken: await issueResetToken(email, user._id),
      expiresIn: RESET_TOKEN_TTL_SECONDS,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  POST /api/v1/auth/reset-password
 * @body   { email, resetToken, newPassword, confirmPassword }
 * Sets the new password and signs the account out everywhere.
 */
exports.resetPassword = async (req, res, next) => {
  try {
    const { resetToken, newPassword, confirmPassword } = req.body ?? {};
    const email = requireEmail(req.body?.email);
    requirePasswordPair(newPassword, confirmPassword);

    const invalid = () => new AppError('This reset link has expired. Please request a new code.', 401);

    // Check the token before revealing anything about the password, then use it up.
    const userId = await peekResetToken(email, resetToken);
    if (!userId) throw invalid();

    const user = await User.findOne({ _id: userId, email }).select('+password').lean();
    if (!user) throw invalid();
    const password = await hashDifferentPassword(newPassword, user.password);

    if (!(await consumeResetToken(email, resetToken))) throw invalid();
    // A new password also stops a recovery that someone else may have asked for.
    await User.updateOne({ _id: user._id }, { $set: { password, recoverAt: null } });
    await Promise.all([revokeUserSessions(user._id), clearFailedLogins(email)]);
    clearSessionCookie(res);

    return res.status(200).json({
      success: true,
      message: 'Password reset successfully. Please log in with your new password.',
    });
  } catch (error) {
    return next(error);
  }
};
