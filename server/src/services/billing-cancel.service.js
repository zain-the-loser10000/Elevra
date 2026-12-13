/**
 * @file billing-cancel.service.js
 * @module services/billingCancelService
 * @description Stops an account's subscriptions on Polar and on Google Play. A deleted account keeps
 * the period it has paid for, in case it is recovered; a purged one loses it at once.
 */

const User = require('../models/user.schema');
const AppError = require('../errors/app-error');
const { polarRequest } = require('../config/polar.config');
const {
  getPlaySubscription,
  cancelPlaySubscription,
} = require('../config/google-play.config');

// Polar statuses whose running period is paid for.
const PAID_UP = ['active', 'trialing'];
const NOTHING_TO_CANCEL = [
  'SUBSCRIPTION_STATE_CANCELED',
  'SUBSCRIPTION_STATE_EXPIRED',
  'SUBSCRIPTION_STATE_PENDING_PURCHASE_CANCELED',
];

// Polar is also asked by user id: the stored id is missing when a webhook never arrived.
const stopPolar = async (userId, storedId, revoke) => {
  const result = { stopped: false, ended: false };
  if (!process.env.POLAR_ACCESS_TOKEN) return result;

  const { items = [] } = await polarRequest(
    'GET',
    `/subscriptions/?external_customer_id=${userId}&limit=100`
  );
  const live = items.filter(
    (item) =>
      item.customer?.external_id === String(userId) &&
      item.status !== 'canceled'
  );
  if (storedId && !items.some((item) => item.id === storedId)) {
    live.push({ id: storedId });
  }

  for (const { id, status, cancel_at_period_end: ending } of live) {
    const keepPeriod = !revoke && PAID_UP.includes(status);
    if (keepPeriod && ending) continue;
    const path = `/subscriptions/${encodeURIComponent(id)}`;
    try {
      if (keepPeriod) {
        await polarRequest('PATCH', path, { cancel_at_period_end: true });
      } else {
        await polarRequest('DELETE', path);
        result.ended = true;
      }
      result.stopped = true;
    } catch (error) {
      // 403: already canceled or revoked, 404: no longer exists.
      if (![403, 404].includes(error.status)) throw error;
    }
  }
  return result;
};

// Stops renewal. Google keeps the already paid period and refunds nothing.
const stopPlay = async (token) => {
  if (!token) return false;
  try {
    const purchase = await getPlaySubscription(token);
    if (NOTHING_TO_CANCEL.includes(purchase.subscriptionState)) return false;
    await cancelPlaySubscription(purchase.lineItems[0].productId, token);
    return true;
  } catch (error) {
    if (error.providerStatus !== 410) throw error; // 410: long expired
    return false;
  }
};

/**
 * Stops every renewal. `stopped`: something that was still billing no longer will.
 * `ended`: a Polar subscription was ended right away. With `revoke`, all of them are.
 */
exports.stopBilling = async (userId, { revoke = false } = {}) => {
  const user = await User.findById(userId)
    .select('polarSubscriptionId googlePurchaseToken')
    .lean();
  try {
    const polar = await stopPolar(userId, user?.polarSubscriptionId, revoke);
    const play = await stopPlay(user?.googlePurchaseToken);
    return { stopped: polar.stopped || play, ended: polar.ended };
  } catch (error) {
    console.error(
      '❌ [Billing] Cancel on account deletion failed:',
      error.message
    );
    throw new AppError(
      'Could not cancel your subscription, so the account was not deleted. Please try again.',
      502
    );
  }
};
