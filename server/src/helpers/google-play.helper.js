/**
 * @file google-play.helper.js
 * @module helpers/googlePlayHelper
 * @description Pure mapping from a Google Play `subscriptionsv2` purchase to the fields a user stores.
 */

const {
  SUBSCRIPTION_PLAN,
  SUBSCRIPTION_STATUS,
  PAID_SUBSCRIPTION_STATUSES,
} = require('../constants/subscription.constant');
const { planForPlayProduct } = require('../config/subscription.config');

const STATUS_BY_STATE = {
  SUBSCRIPTION_STATE_ACTIVE: SUBSCRIPTION_STATUS.ACTIVE,
  SUBSCRIPTION_STATE_IN_GRACE_PERIOD: SUBSCRIPTION_STATUS.PAST_DUE,
  SUBSCRIPTION_STATE_CANCELED: SUBSCRIPTION_STATUS.CANCELED,
  SUBSCRIPTION_STATE_ON_HOLD: SUBSCRIPTION_STATUS.UNPAID,
  SUBSCRIPTION_STATE_PAUSED: SUBSCRIPTION_STATUS.PAUSED,
  SUBSCRIPTION_STATE_PENDING: SUBSCRIPTION_STATUS.INCOMPLETE,
  SUBSCRIPTION_STATE_PENDING_PURCHASE_CANCELED:
    SUBSCRIPTION_STATUS.INCOMPLETE_EXPIRED,
  SUBSCRIPTION_STATE_EXPIRED: SUBSCRIPTION_STATUS.CANCELED,
};

const playFields = (purchase, now = new Date()) => {
  const item = purchase.lineItems?.[0];
  const expiry = item?.expiryTime ? new Date(item.expiryTime) : null;
  // A canceled subscription is still paid for until it expires.
  const canceled =
    purchase.subscriptionState === 'SUBSCRIPTION_STATE_CANCELED';
  const running = canceled && expiry > now;
  const status = running
    ? SUBSCRIPTION_STATUS.ACTIVE
    : (STATUS_BY_STATE[purchase.subscriptionState] ??
      SUBSCRIPTION_STATUS.INCOMPLETE);
  const plan = planForPlayProduct(item?.productId);
  const entitled = plan && PAID_SUBSCRIPTION_STATUSES.includes(status);

  return {
    subscriptionPlan: entitled ? plan : SUBSCRIPTION_PLAN.FREE_TRIAL,
    subscriptionStatus: status,
    currentPeriodStart: purchase.startTime ? new Date(purchase.startTime) : null,
    currentPeriodEnd: expiry,
    cancelAtPeriodEnd: Boolean(running),
    subscriptionEndsAt: canceled ? expiry : null,
  };
};

module.exports = { playFields };
