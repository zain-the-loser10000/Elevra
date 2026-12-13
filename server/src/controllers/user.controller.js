/**
 * @file user.controller.js
 * @module controllers/userController
 * @description The signed-in user's profile and account. Authentication lives in auth.controller.
 */

const User = require('../models/user.schema');
const AppError = require('../errors/app-error');
const {
  USER_RESPONSE_FIELDS,
  formatUser,
} = require('../helpers/user-response.helper');
const { clearSessionCookie } = require('../helpers/session.helper');
const { revokeUserSessions } = require('../services/session.service');
const { clearAuthState } = require('../services/auth-state.service');
const { sendAccountDeletedEmail } = require('../utils/email.util');
const { softDeleteAccount } = require('../services/account.service');
const { RECOVERY_DAYS } = require('../constants/account.constant');

const NAME_MIN = 3;
const NAME_MAX = 80;

/**
 * @route  GET /api/v1/user/profile
 */
exports.getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userId)
      .select(USER_RESPONSE_FIELDS)
      .lean();
    if (!user) throw new AppError('User not found.', 404);

    return res.status(200).json({
      success: true,
      message: 'Profile fetched successfully!',
      user: formatUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  PATCH /api/v1/user/profile
 * @body   { fullName }
 */
exports.updateProfile = async (req, res, next) => {
  try {
    const { fullName } = req.body ?? {};
    const name =
      typeof fullName === 'string' ? fullName.trim().replace(/\s+/g, ' ') : '';
    if (name.length < NAME_MIN || name.length > NAME_MAX) {
      throw new AppError(
        `Full name must be ${NAME_MIN}-${NAME_MAX} characters.`,
        400
      );
    }

    const user = await User.findByIdAndUpdate(
      req.user.userId,
      { $set: { fullName: name } },
      {
        returnDocument: 'after',
        runValidators: true,
        projection: USER_RESPONSE_FIELDS,
        lean: true,
      }
    );
    if (!user) throw new AppError('User not found.', 404);

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: formatUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  DELETE /api/v1/user/account
 * Deletes the account and signs it out everywhere. It can be recovered by an appeal within
 * `RECOVERY_DAYS`; see account.service.
 */
exports.deleteAccount = async (req, res, next) => {
  try {
    const { userId, email, fullName } = req.user;

    const { canceledPlan, recoverUntil } = await softDeleteAccount(userId);
    await Promise.all([revokeUserSessions(userId), clearAuthState(email)]);
    clearSessionCookie(res);
    // Never fails the request: the account is already deleted.
    await sendAccountDeletedEmail(email, fullName, { canceledPlan, recoverUntil });

    return res.status(200).json({
      success: true,
      message: `Your account has been deleted. You have ${RECOVERY_DAYS} days to recover it.`,
      recoverUntil,
      email: req.user.email,
    });
  } catch (error) {
    return next(error);
  }
};
