/**
 * @file subscription.helper.js
 * @module helpers/subscriptionHelper
 * @description Pure helpers for reading plan state and Polar subscription objects.
 */

const {
  SUBSCRIPTION_PLAN,
  SUBSCRIPTION_STATUS,
  PAID_PLANS,
  PAID_SUBSCRIPTION_STATUSES,
} = require('../constants/subscription.constant');
const { planForSubscription } = require('../config/subscription.config');

/** True when the user is on a paid plan whose status still grants access. */
const hasPaidAccess = (user) =>
  PAID_PLANS.includes(user.subscriptionPlan) &&
  PAID_SUBSCRIPTION_STATUSES.includes(user.subscriptionStatus);

/** True while the app may be used: a live paid plan, or a free trial that has not run out. */
const hasAccess = (user) =>
  hasPaidAccess(user) ||
  (user.subscriptionPlan === SUBSCRIPTION_PLAN.FREE_TRIAL &&
    !(user.trialExpiresAt && new Date(user.trialExpiresAt) < new Date()));

/** What to store once a subscription has ended: back to the free-trial plan, nothing left to bill. */
const endedFields = (endedAt) => ({
  subscriptionPlan: SUBSCRIPTION_PLAN.FREE_TRIAL,
  subscriptionStatus: SUBSCRIPTION_STATUS.CANCELED,
  polarSubscriptionId: null,
  polarProductId: null,
  currentPeriodStart: null,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  subscriptionEndsAt: toDate(endedAt) ?? new Date(),
});

/** Reads a field that Polar sends in snake_case (webhooks, REST) or camelCase (SDK objects). */
const field = (object, snake) => {
  const camel = snake.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
  return object?.[snake] ?? object?.[camel];
};

const toDate = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};

/**
 * The fields to store for a Polar subscription. Paid access is only granted while the status is paid;
 * anything else (unpaid, canceled, paused, incomplete...) drops the user back to the free-trial plan.
 */
const subscriptionFields = (subscription) => {
  const status = subscription.status;
  const productId =
    field(subscription, 'product_id') ?? subscription.product?.id ?? null;
  const paidPlan = planForSubscription({
    productId,
    interval: field(subscription, 'recurring_interval'),
  });
  const entitled = PAID_SUBSCRIPTION_STATUSES.includes(status) && paidPlan;

  return {
    polarCustomerId:
      field(subscription, 'customer_id') ?? subscription.customer?.id ?? null,
    polarSubscriptionId: subscription.id,
    polarProductId: productId,
    subscriptionPlan: entitled ? paidPlan : SUBSCRIPTION_PLAN.FREE_TRIAL,
    subscriptionStatus: status,
    currentPeriodStart: toDate(field(subscription, 'current_period_start')),
    currentPeriodEnd: toDate(field(subscription, 'current_period_end')),
    cancelAtPeriodEnd: Boolean(field(subscription, 'cancel_at_period_end')),
    canceledAt: toDate(field(subscription, 'canceled_at')),
    subscriptionEndsAt: toDate(
      field(subscription, 'ended_at') ?? field(subscription, 'ends_at')
    ),
    cancellationReason:
      field(subscription, 'customer_cancellation_reason') ?? null,
  };
};

module.exports = {
  hasAccess,
  hasPaidAccess,
  subscriptionFields,
  endedFields,
  field,
};
