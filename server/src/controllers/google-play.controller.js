/**
 * @file google-play.controller.js
 * @module controllers/googlePlayController
 * @description Subscriptions bought in the Android app. The purchase token from the app or from a
 * Play notification is only a pointer: what gets stored is always what Google's API says.
 */

const { OAuth2Client } = require('google-auth-library');
const User = require('../models/user.schema');
const AppError = require('../errors/app-error');
const {
  PACKAGE_NAME,
  getPlaySubscription,
  acknowledgePlaySubscription,
} = require('../config/google-play.config');
const { playFields } = require('../helpers/google-play.helper');
const { hasPaidAccess } = require('../helpers/subscription.helper');
const { requireText } = require('../helpers/validation.helper');

const TOKEN_MAX = 1000;
const oauth = new OAuth2Client();

/** Stores Google's view of `token` on the user and returns the stored fields. */
const applyPurchase = async (userId, token, purchase) => {
  const fields = { ...playFields(purchase), googlePurchaseToken: token };
  // A dead purchase must not take away access that another subscription gives.
  const filter = hasPaidAccess(fields)
    ? { _id: userId }
    : { _id: userId, googlePurchaseToken: token };
  await User.updateOne(filter, { $set: fields });

  if (
    hasPaidAccess(fields) &&
    purchase.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING'
  ) {
    await acknowledgePlaySubscription(purchase.lineItems[0].productId, token);
  }
  return fields;
};

/**
 * @route  POST /api/v1/subscription/google/verify
 * @body   { purchaseToken }
 */
exports.verifyPurchase = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const token = requireText(
      req.body?.purchaseToken,
      'Purchase token',
      TOKEN_MAX
    );
    const purchase = await getPlaySubscription(token);

    // The app starts every purchase with the buyer's user id, so a token cannot be shared.
    const buyer =
      purchase.externalAccountIdentifiers?.obfuscatedExternalAccountId;
    if (buyer !== String(userId)) {
      throw new AppError('This purchase belongs to another account.', 403);
    }

    const fields = await applyPurchase(userId, token, purchase);
    if (!hasPaidAccess(fields)) {
      throw new AppError('This purchase is not active yet.', 409);
    }
    return res.status(200).json({ success: true, message: 'Premium is active.' });
  } catch (error) {
    return next(error);
  }
};

// Pub/Sub signs each push with a Google identity token for the address it is configured with.
const isFromPubSub = async (header = '') => {
  const audience = process.env.GOOGLE_PLAY_PUSH_AUDIENCE;
  const email = process.env.GOOGLE_PLAY_PUSH_EMAIL;
  if (!audience || !email || !header.startsWith('Bearer ')) return false;
  try {
    const ticket = await oauth.verifyIdToken({
      idToken: header.slice(7),
      audience,
    });
    const claims = ticket.getPayload();
    return claims.email === email && claims.email_verified === true;
  } catch {
    return false;
  }
};

/**
 * @route  POST /api/v1/webhook/google-play
 * Real-time developer notifications: renewals, cancellations, holds, refunds.
 */
exports.handleNotification = async (req, res) => {
  if (!(await isFromPubSub(req.headers.authorization))) {
    return res.status(403).send('Notification verification failed.');
  }
  try {
    const data = JSON.parse(
      Buffer.from(req.body?.message?.data ?? '', 'base64').toString() || '{}'
    );
    const token =
      data.subscriptionNotification?.purchaseToken ??
      data.voidedPurchaseNotification?.purchaseToken;
    if (data.packageName !== PACKAGE_NAME || !token) {
      return res.json({ received: true });
    }

    const purchase = await getPlaySubscription(token);
    const user =
      (await User.findOne({ googlePurchaseToken: token }).select('_id').lean()) ??
      (await User.findOne({
        _id: purchase.externalAccountIdentifiers?.obfuscatedExternalAccountId,
      })
        .select('_id')
        .lean()
        .catch(() => null));
    if (user) {
      const fields = await applyPurchase(user._id, token, purchase);
      console.log(
        `✅ [Play] user ${user._id} is now ${fields.subscriptionStatus} (${fields.subscriptionPlan}).`
      );
    }
    return res.json({ received: true });
  } catch (error) {
    // Google no longer knows very old tokens; retrying those would never succeed.
    if (error.providerStatus === 410) return res.json({ received: true });
    console.error('❌ [Play] Notification failed:', error.message);
    return res.status(500).send('Notification processing failed.');
  }
};
