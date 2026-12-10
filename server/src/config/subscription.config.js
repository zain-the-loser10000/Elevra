/**
 * @file subscription.config.js
 * @module config/subscriptionConfig
 * @description Which Polar product sells each paid plan, and how to map a Polar subscription back to a plan.
 */

const { SUBSCRIPTION_PLAN } = require('../constants/subscription.constant');

const PLAN_SETTINGS = {
  [SUBSCRIPTION_PLAN.MONTHLY]: {
    productEnv: 'POLAR_MONTHLY_PRODUCT_ID',
    interval: 'month',
  },
  [SUBSCRIPTION_PLAN.YEARLY]: {
    productEnv: 'POLAR_YEARLY_PRODUCT_ID',
    interval: 'year',
  },
};

/** Polar product id configured for a plan, or null. */
exports.productIdFor = (plan) =>
  process.env[PLAN_SETTINGS[plan]?.productEnv] || null;

/** Plan a Polar subscription belongs to: by configured product id first, then by billing interval. */
exports.planForSubscription = ({ productId, interval }) => {
  for (const [plan, setting] of Object.entries(PLAN_SETTINGS)) {
    if (productId && process.env[setting.productEnv] === productId) return plan;
  }
  const byInterval = Object.entries(PLAN_SETTINGS).find(
    ([, setting]) => setting.interval === interval
  );
  return byInterval ? byInterval[0] : null;
};
