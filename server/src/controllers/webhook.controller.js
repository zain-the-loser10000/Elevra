/**
 * @file webhook.controller.js
 * @module controllers/webHookController
 * @description Polar webhook: keeps each user's plan in step with their Polar subscription.
 */

const { isValidObjectId } = require('mongoose');
const { getRedisClient, redisKeyPrefix } = require('../config/redis.config');
const User = require('../models/user.schema');
const { polarRequest } = require('../config/polar.config');
const {
  hasPaidAccess,
  subscriptionFields,
  endedFields,
  field,
} = require('../helpers/subscription.helper');
const { verifyPolarWebhook } = require('../helpers/polar-webhook.helper');

const EVENT_DONE_TTL_SECONDS = 7 * 24 * 60 * 60;
const EVENT_LOCK_TTL_SECONDS = 5 * 60;

/**
 * Which account this subscription or order belongs to. The checkout metadata comes first: Polar reuses a
 * customer (matched by email) with its original external id, so after an account is deleted and registered
 * again that id still points at the old account. Falls back to the external id, then the linked customer.
 */
const resolveUserId = async (subscription) => {
  const tags = [
    subscription.metadata?.userId,
    subscription.customer?.external_id ?? subscription.customer?.externalId,
  ];
  for (const id of tags) {
    if (isValidObjectId(id) && (await User.exists({ _id: id })))
      return String(id);
  }
  const customerId =
    field(subscription, 'customer_id') ?? subscription.customer?.id;
  const user =
    customerId &&
    (await User.findOne({ polarCustomerId: customerId }).select('_id').lean());
  return user ? String(user._id) : null;
};

/** Created, active, renewed, updated, canceled-at-period-end, uncanceled, past due, paused, resumed... */
const onSubscriptionChanged = async (subscription) => {
  const userId = await resolveUserId(subscription);
  if (!userId) {
    console.error(
      `⚠️ [Polar] subscription ${subscription.id}: no user matches this customer.`
    );
    return;
  }
  const fields = subscriptionFields(subscription);
  // A dead subscription must not overwrite a newer one the user has since bought.
  const filter = hasPaidAccess(fields)
    ? { _id: userId }
    : {
        _id: userId,
        $or: [
          { polarSubscriptionId: subscription.id },
          { polarSubscriptionId: null },
        ],
      };
  await User.updateOne(filter, { $set: fields });
  console.log(
    `✅ [Polar] user ${userId} is now ${fields.subscriptionStatus} (${fields.subscriptionPlan}).`
  );
};

/** Access ended (period ran out after a cancellation, immediate revoke, or payment retries exhausted). */
const onSubscriptionRevoked = async (subscription) => {
  const userId = await resolveUserId(subscription);
  if (!userId) return;
  await User.updateOne(
    // Ignore a late event for an older subscription the user has since replaced.
    {
      _id: userId,
      $or: [
        { polarSubscriptionId: subscription.id },
        { polarSubscriptionId: null },
      ],
    },
    { $set: endedFields(field(subscription, 'ended_at')) }
  );
  console.log(`🗑️ [Polar] user ${userId} subscription ended.`);
};

/**
 * A refund made in the Polar dashboard. Polar does not end a subscription when its order is refunded,
 * so a full refund of the current subscription ends it here. A partial refund is only recorded.
 */
const onOrderRefunded = async (order) => {
  const userId = await resolveUserId(order);
  if (!userId) return;
  await User.updateOne(
    { _id: userId },
    {
      $set: {
        lastRefundedAt: new Date(),
        lastRefundedAmount: field(order, 'refunded_amount') ?? null,
        lastRefundedCurrency: order.currency ?? null,
      },
    }
  );

  const subscriptionId = field(order, 'subscription_id');
  if (order.status !== 'refunded' || !subscriptionId) return;
  const current = { _id: userId, polarSubscriptionId: subscriptionId };
  if (!(await User.exists(current))) return;

  try {
    await polarRequest(
      'DELETE',
      `/subscriptions/${encodeURIComponent(subscriptionId)}`
    );
  } catch (error) {
    // 403 / 404: Polar already ended it. Anything else fails the delivery so Polar retries.
    if (error.status !== 403 && error.status !== 404) throw error;
  }
  await User.updateOne(current, { $set: endedFields() });
  console.log(`💸 [Polar] user ${userId} refunded; subscription ended.`);
};

const HANDLERS = {
  'order.refunded': onOrderRefunded,
  'subscription.created': onSubscriptionChanged,
  'subscription.active': onSubscriptionChanged,
  'subscription.updated': onSubscriptionChanged,
  'subscription.canceled': onSubscriptionChanged, // still has access until the period ends
  'subscription.uncanceled': onSubscriptionChanged,
  'subscription.past_due': onSubscriptionChanged,
  'subscription.paused': onSubscriptionChanged,
  'subscription.resumed': onSubscriptionChanged,
  'subscription.cycled': onSubscriptionChanged,
  'subscription.revoked': onSubscriptionRevoked,
};

/**
 * @route  POST /api/v1/webhook/polar-webhook (raw body; signature checked)
 * A bad signature gets 403 (Polar will not succeed on retry); a failure while processing gets 500 so Polar
 * retries. Each delivery (webhook-id) is processed once, even when Polar sends it again.
 */
exports.handleWebhook = async (req, res) => {
  let event;
  try {
    event = verifyPolarWebhook(
      req.body,
      req.headers,
      process.env.POLAR_WEBHOOK_SECRET
    );
  } catch (error) {
    console.error('❌ [Polar] Webhook rejected:', error.message);
    return res.status(403).send('Webhook verification failed.');
  }

  const handler = HANDLERS[event.type];
  if (!handler) return res.status(202).json({ received: true });

  const redis = await getRedisClient().catch(() => null);
  const key = `${redisKeyPrefix}:polar-event:${req.headers['webhook-id']}`;
  try {
    if (redis) {
      const claimed = await redis.sendCommand([
        'SET',
        key,
        'processing',
        'NX',
        'EX',
        String(EVENT_LOCK_TTL_SECONDS),
      ]);
      if (claimed !== 'OK')
        return res.json({ received: true, duplicate: true });
    }
    await handler(event.data);
    if (redis)
      await redis
        .sendCommand(['SET', key, 'done', 'EX', String(EVENT_DONE_TTL_SECONDS)])
        .catch(() => {});
    return res.json({ received: true });
  } catch (error) {
    console.error(`❌ [Polar] ${event.type} failed:`, error.message);
    if (redis) await redis.sendCommand(['DEL', key]).catch(() => {});
    return res.status(500).send('Webhook processing failed.');
  }
};
