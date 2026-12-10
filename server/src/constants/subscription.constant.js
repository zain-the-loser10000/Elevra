/**
 * @file subscription.constant.js
 * @module constants/subscriptionConstant
 * @description Subscription plans and Polar billing statuses for Elevra users.
 */

const { deepFreeze } = require('../helpers/deep-freeze.helper');

const SUBSCRIPTION_PLAN = {
  FREE_TRIAL: 'free_trial',
  MONTHLY: 'monthly',
  YEARLY: 'yearly',
};

/**
 * Mirrors every status Polar can report for a subscription, so the webhook can
 * store `subscription.status` as-is without failing schema validation later.
 */
const SUBSCRIPTION_STATUS = {
  TRIALING: 'trialing',
  ACTIVE: 'active',
  INCOMPLETE: 'incomplete',
  INCOMPLETE_EXPIRED: 'incomplete_expired',
  PAST_DUE: 'past_due',
  CANCELED: 'canceled',
  UNPAID: 'unpaid',
  PAUSED: 'paused',
  TRIAL_ENDED: 'trial_ended',
};

/** Statuses that still grant paid access. */
const PAID_SUBSCRIPTION_STATUSES = [
  SUBSCRIPTION_STATUS.ACTIVE,
  SUBSCRIPTION_STATUS.TRIALING,
  SUBSCRIPTION_STATUS.PAST_DUE,
];

/** Plans a customer pays for (everything except the free trial). */
const PAID_PLANS = [SUBSCRIPTION_PLAN.MONTHLY, SUBSCRIPTION_PLAN.YEARLY];

/** The cancellation reasons Polar accepts. */
const CANCELLATION_REASONS = [
  'customer_service',
  'low_quality',
  'missing_features',
  'switched_service',
  'too_complex',
  'too_expensive',
  'unused',
  'other',
];

module.exports = deepFreeze({
  CANCELLATION_REASONS,
  SUBSCRIPTION_PLAN,
  SUBSCRIPTION_PLANS: Object.values(SUBSCRIPTION_PLAN),
  SUBSCRIPTION_STATUS,
  SUBSCRIPTION_STATUSES: Object.values(SUBSCRIPTION_STATUS),
  PAID_SUBSCRIPTION_STATUSES,
  PAID_PLANS,
});
