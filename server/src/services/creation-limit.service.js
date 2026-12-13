/**
 * @file creation-limit.service.js
 * @module services/creationLimitService
 * @description Plan rules: paid plans are unlimited, the free trial is time-limited and capped per day.
 */

const User = require('../models/user.schema');
const AppError = require('../errors/app-error');
const {
  SUBSCRIPTION_PLAN,
  PAID_PLANS,
} = require('../constants/subscription.constant');
const { hasPaidAccess } = require('../helpers/subscription.helper');

const UPGRADE = 'UPGRADE_REQUIRED';

/**
 * Throws unless the user may use the app: a paid subscription in good standing, or an unexpired free trial.
 * @returns {boolean} true when the user is on a paid plan (no daily caps apply).
 */
const checkAccess = (user) => {
  if (!user) throw new AppError('User account not found.', 404);
  if (hasPaidAccess(user)) return true;
  if (PAID_PLANS.includes(user.subscriptionPlan)) {
    throw new AppError(
      'Your subscription is not active. Please update your billing details to continue.',
      403,
      UPGRADE
    );
  }
  if (user.subscriptionPlan !== SUBSCRIPTION_PLAN.FREE_TRIAL) {
    throw new AppError(
      'Invalid subscription status. Please contact support.',
      403,
      UPGRADE
    );
  }
  if (user.trialExpiresAt && new Date(user.trialExpiresAt) < new Date()) {
    throw new AppError(
      'Your 15-day free trial has expired. Upgrade to Premium for unlimited access.',
      403,
      UPGRADE
    );
  }
  return false;
};

const findUser = (userId) =>
  User.findById(userId)
    .select('subscriptionPlan subscriptionStatus trialExpiresAt')
    .lean();

/** @throws {AppError} 403 expired trial / inactive subscription, 404 unknown user. */
exports.assertActiveAccess = async (userId) => {
  checkAccess(await findUser(userId));
};

/**
 * @param {object} params
 * @param {string} params.userId
 * @param {import('mongoose').Model} params.Model The collection being created into.
 * @param {number} params.dailyLimit Free-trial cap per day (Infinity = no cap, only the access check applies).
 * @param {object} [params.countFilter] Extra filter for what counts towards the cap.
 * @param {string} params.noun Plural name for messages, e.g. "goals".
 * @throws {AppError} 403 no access, 404 unknown user, 429 daily cap reached.
 */
exports.assertCanCreate = async ({
  userId,
  Model,
  dailyLimit,
  noun,
  countFilter = {},
}) => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [user, createdToday] = await Promise.all([
    findUser(userId),
    Number.isFinite(dailyLimit)
      ? Model.countDocuments({
          userId,
          ...countFilter,
          createdAt: { $gte: startOfToday },
        })
      : 0,
  ]);

  if (checkAccess(user)) return;
  if (createdToday >= dailyLimit) {
    const label = dailyLimit === 1 ? noun.replace(/s$/, '') : noun;
    throw new AppError(
      `The free trial allows ${dailyLimit} ${label} per day. Upgrade to Premium for unlimited ${noun}.`,
      429
    );
  }
};
