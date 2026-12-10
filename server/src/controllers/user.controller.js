/**
 * @file user.controller.js
 * @module controllers/userController
 * @description The signed-in user's profile and account. Authentication lives in auth.controller.
 */

const User = require('../models/user.schema');
const Goal = require('../models/goal.schema');
const Habit = require('../models/habit.schema');
const Todo = require('../models/todo.schema');
const Journal = require('../models/journal.schema');
const Analytics = require('../models/analytic.schema');
const AppError = require('../errors/app-error');
const {
  USER_RESPONSE_FIELDS,
  formatUser,
} = require('../helpers/user-response.helper');
const { clearSessionCookie } = require('../helpers/session.helper');
const { revokeUserSessions } = require('../services/session.service');
const { clearAuthState } = require('../services/auth-state.service');
const { polarRequest } = require('../config/polar.config');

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
 * Permanently deletes the account, all of its data and its Redis session/auth state.
 */
exports.deleteAccount = async (req, res, next) => {
  try {
    const { userId, email } = req.user;

    // End billing first: deleting the account must never leave a subscription charging the card.
    const { polarSubscriptionId } =
      (await User.findById(userId).select('polarSubscriptionId').lean()) ?? {};
    if (polarSubscriptionId) {
      try {
        await polarRequest('DELETE', `/subscriptions/${polarSubscriptionId}`);
      } catch (billingError) {
        // 403: already canceled/revoked, 404: no longer exists. Both mean nothing is left to bill.
        if (![403, 404].includes(billingError.status)) {
          console.error(
            '❌ [Polar] Revoke on account deletion failed:',
            billingError.message
          );
          throw new AppError(
            'Could not cancel your subscription, so the account was not deleted. Please try again.',
            502
          );
        }
      }
    }

    const deleted = await User.findByIdAndDelete(userId).select('_id').lean();
    if (!deleted) throw new AppError('User not found or already deleted.', 404);

    await Promise.all([
      revokeUserSessions(userId),
      clearAuthState(email),
      Goal.deleteMany({ userId }),
      Todo.deleteMany({ userId }),
      Journal.deleteMany({ userId }),
      Habit.deleteMany({ userId }),
      Analytics.deleteMany({ userId }),
    ]);
    clearSessionCookie(res);

    return res.status(200).json({
      success: true,
      message: 'Your account has been permanently deleted.',
    });
  } catch (error) {
    return next(error);
  }
};
