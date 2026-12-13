/**
 * @file subscription.controller.js
 * @module controllers/subscriptionController
 * @description Premium purchase (Polar checkout), status, cancel / resume and the Polar customer portal.
 * Refunds are made in the Polar dashboard and arrive through the webhook.
 */

const User = require('../models/user.schema');
const AppError = require('../errors/app-error');
const { polarRequest } = require('../config/polar.config');
const { productIdFor } = require('../config/subscription.config');
const {
  hasPaidAccess,
  subscriptionFields,
} = require('../helpers/subscription.helper');
const {
  PAID_PLANS,
  CANCELLATION_REASONS,
} = require('../constants/subscription.constant');
const {
  requireEnum,
  optionalText,
} = require('../helpers/validation.helper');

const PAYMENTS_UNAVAILABLE =
  'Payments are not available right now. Please try again later.';

/** Runs a Polar call; any Polar/network failure becomes a 502 without leaking provider details. */
const callPolar = async (...args) => {
  try {
    return await polarRequest(...args);
  } catch (error) {
    if (error instanceof AppError) throw error;
    console.error(
      '❌ [Polar] Request failed:',
      error.message,
      error.detail ?? ''
    );
    const failure = new AppError(PAYMENTS_UNAVAILABLE, 502);
    failure.providerStatus = error.status;
    throw failure;
  }
};

const STATUS_FIELDS =
  'subscriptionPlan subscriptionStatus polarSubscriptionId googlePurchaseToken currentPeriodStart currentPeriodEnd ' +
  'cancelAtPeriodEnd canceledAt subscriptionEndsAt cancellationReason trialExpiresAt ' +
  'lastRefundedAt lastRefundedAmount lastRefundedCurrency';

const findSubscriber = async (userId) => {
  const user = await User.findById(userId).select(STATUS_FIELDS).lean();
  if (!user) throw new AppError('User account not found.', 404);
  return user;
};

/** What the app needs to draw the subscription screen. Provider ids stay on the server. */
const formatSubscription = (user) => ({
  plan: user.subscriptionPlan,
  status: user.subscriptionStatus,
  isPremium: hasPaidAccess(user),
  // Where a paid plan is managed: the Play Store or Polar's portal.
  store: user.googlePurchaseToken ? 'google' : 'polar',
  cancelAtPeriodEnd: Boolean(user.cancelAtPeriodEnd),
  currentPeriodStart: user.currentPeriodStart ?? null,
  currentPeriodEnd: user.currentPeriodEnd ?? null,
  canceledAt: user.canceledAt ?? null,
  endsAt: user.subscriptionEndsAt ?? null,
  cancellationReason: user.cancellationReason ?? null,
  trialExpiresAt: user.trialExpiresAt ?? null,
  lastRefund: user.lastRefundedAt
    ? {
        at: user.lastRefundedAt,
        amount: user.lastRefundedAmount,
        currency: user.lastRefundedCurrency,
      }
    : null,
});

/** Changes the subscription on Polar, then stores Polar's answer right away (the webhook confirms it later). */
const updateSubscription = async (user, body) => {
  let subscription;
  try {
    subscription = await callPolar(
      'PATCH',
      `/subscriptions/${encodeURIComponent(user.polarSubscriptionId)}`,
      body
    );
  } catch (error) {
    // 403 already ended, 404 unknown, 409 locked or nothing to resume.
    if ([403, 404, 409].includes(error.providerStatus)) {
      throw new AppError(
        'This subscription cannot be changed right now. Please refresh and try again.',
        409
      );
    }
    throw error;
  }
  return User.findByIdAndUpdate(
    user._id,
    { $set: subscriptionFields(subscription) },
    { returnDocument: 'after' }
  )
    .select(STATUS_FIELDS)
    .lean();
};

/**
 * @route  POST /api/v1/subscription/create-subscription-checkout
 * @body   { plan: 'monthly' | 'yearly' }
 * The user's id is the Polar customer's external id, so the webhook can credit the right account.
 */
exports.createCheckoutSession = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const plan = requireEnum(req.body?.plan, PAID_PLANS, 'plan');

    const user = await User.findById(userId)
      .select('email subscriptionPlan subscriptionStatus')
      .lean();
    if (!user) throw new AppError('User account not found.', 404);

    // A second subscription would bill the customer twice.
    if (hasPaidAccess(user)) {
      return res.status(409).json({
        success: false,
        message: 'You already have an active premium subscription.',
        currentPlan: user.subscriptionPlan,
        status: user.subscriptionStatus,
      });
    }

    const productId = productIdFor(plan);
    if (!productId) throw new AppError(PAYMENTS_UNAVAILABLE, 503);

    const checkout = await callPolar('POST', '/checkouts/', {
      products: [productId],
      external_customer_id: String(userId),
      customer_email: user.email,
      metadata: { userId: String(userId), plan },
      ...(process.env.POLAR_SUCCESS_URL && {
        success_url: process.env.POLAR_SUCCESS_URL,
      }),
    });
    if (!checkout?.url) throw new AppError(PAYMENTS_UNAVAILABLE, 502);

    return res.status(200).json({ success: true, checkoutUrl: checkout.url });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  POST /api/v1/subscription/customer-portal
 * Returns a short-lived Polar portal link where the customer can cancel, update their card and see invoices.
 */
exports.createPortalSession = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userId)
      .select('polarCustomerId')
      .lean();
    if (!user?.polarCustomerId)
      throw new AppError('You do not have a subscription to manage yet.', 404);

    const session = await callPolar('POST', '/customer-sessions/', {
      customer_id: user.polarCustomerId,
      ...(process.env.POLAR_SUCCESS_URL && {
        return_url: process.env.POLAR_SUCCESS_URL,
      }),
    });
    if (!session?.customer_portal_url)
      throw new AppError(PAYMENTS_UNAVAILABLE, 502);

    return res
      .status(200)
      .json({ success: true, portalUrl: session.customer_portal_url });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  GET /api/v1/subscription/status
 */
// Polar's webhooks cannot reach localhost, so in development the plan is read from Polar instead.
const syncFromPolar = async (userId) => {
  const { items } = await callPolar(
    'GET',
    `/subscriptions/?external_customer_id=${userId}&active=true`
  );
  const own = items?.find(
    (item) => item.customer?.external_id === String(userId)
  );
  if (own) {
    await User.updateOne({ _id: userId }, { $set: subscriptionFields(own) });
  }
};

exports.getStatus = async (req, res, next) => {
  try {
    const { userId } = req.user;
    let user = await findSubscriber(userId);
    if (process.env.NODE_ENV === 'development') {
      await syncFromPolar(userId).catch(() => {}); // callPolar has logged it
      user = await findSubscriber(userId);
    }
    return res
      .status(200)
      .json({ success: true, subscription: formatSubscription(user) });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  POST /api/v1/subscription/cancel
 * @body   { reason?, comment? }
 * Stops renewal. The user keeps premium until the paid period ends; Polar then revokes it.
 */
exports.cancelSubscription = async (req, res, next) => {
  try {
    const reason = req.body?.reason
      ? requireEnum(req.body.reason, CANCELLATION_REASONS, 'reason')
      : null;
    const comment = optionalText(req.body?.comment, 'Comment', 500);

    const user = await findSubscriber(req.user.userId);
    if (!hasPaidAccess(user) || !user.polarSubscriptionId)
      throw new AppError('You do not have an active subscription.', 404);
    if (user.cancelAtPeriodEnd)
      throw new AppError('Your subscription is already set to cancel.', 409);

    const updated = await updateSubscription(user, {
      cancel_at_period_end: true,
      ...(reason && { customer_cancellation_reason: reason }),
      ...(comment && { customer_cancellation_comment: comment }),
    });
    return res.status(200).json({
      success: true,
      message:
        'Subscription canceled. You keep premium until the end of the paid period.',
      subscription: formatSubscription(updated),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  POST /api/v1/subscription/resume
 * Undoes a cancellation that has not taken effect yet.
 */
exports.resumeSubscription = async (req, res, next) => {
  try {
    const user = await findSubscriber(req.user.userId);
    if (
      !hasPaidAccess(user) ||
      !user.polarSubscriptionId ||
      !user.cancelAtPeriodEnd
    )
      throw new AppError('There is no pending cancellation to undo.', 409);

    const updated = await updateSubscription(user, {
      cancel_at_period_end: false,
    });
    return res.status(200).json({
      success: true,
      message: 'Subscription resumed. It will renew as usual.',
      subscription: formatSubscription(updated),
    });
  } catch (error) {
    return next(error);
  }
};
