/**
 * @file user.schema.js
 * @module models/userSchema
 * @description User schema for authentication, profile and Polar billing state.
 * Short-lived auth state (sessions, email OTPs, failed-login counters) lives in Redis,
 * see services/session.service.js and services/auth-state.service.js.
 */

const mongoose = require('mongoose');
const {
  SUBSCRIPTION_PLAN,
  SUBSCRIPTION_PLANS,
  SUBSCRIPTION_STATUS,
  SUBSCRIPTION_STATUSES,
} = require('../constants/subscription.constant');

const { Schema, model } = mongoose;

const userSchema = new Schema(
  {
    // Profile
    fullName: { type: String, required: true, trim: true },
    profilePicture: { type: String, default: null },
    isTermCondition: { type: Boolean, required: true, default: false },

    // Authentication & Identity
    email: { type: String, lowercase: true, trim: true },
    password: { type: String, default: null, select: false },
    isEmailVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    lastLogin: { type: Date, default: null },
    // Set when the owner deletes the account; it can be recovered for a while, then it is erased.
    deletedAt: { type: Date, default: null },
    recoverAt: { type: Date, default: null }, // an approved appeal restores the account then

    // Subscription & Billing (Polar)
    polarCustomerId: { type: String, default: null },
    polarSubscriptionId: { type: String, default: null },
    polarProductId: { type: String, default: null },
    googlePurchaseToken: { type: String, default: null }, // Android app purchases
    subscriptionPlan: {
      type: String,
      enum: SUBSCRIPTION_PLANS,
      default: SUBSCRIPTION_PLAN.FREE_TRIAL,
    },
    subscriptionStatus: {
      type: String,
      enum: SUBSCRIPTION_STATUSES,
      default: SUBSCRIPTION_STATUS.TRIALING,
    },
    trialExpiresAt: { type: Date, default: null },
    currentPeriodStart: { type: Date, default: null },
    currentPeriodEnd: { type: Date, default: null },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    canceledAt: { type: Date, default: null },
    subscriptionEndsAt: { type: Date, default: null },
    cancellationReason: { type: String, default: null },
    lastRefundedAt: { type: Date, default: null },
    lastRefundedAmount: { type: Number, default: null }, // minor units (paisa/cents)
    lastRefundedCurrency: { type: String, default: null },
  },
  { timestamps: true }
);

// Same definition as the existing email_1 index (unique, sparse) so it is reused as-is
userSchema.index({ email: 1 }, { unique: true, sparse: true });

// Trial reminder sweep, and webhook lookups by Polar customer
userSchema.index({ subscriptionPlan: 1, trialExpiresAt: 1 });
userSchema.index(
  { deletedAt: 1 },
  { partialFilterExpression: { deletedAt: { $type: 'date' } } }
);
userSchema.index(
  { recoverAt: 1 },
  { partialFilterExpression: { recoverAt: { $type: 'date' } } }
);
userSchema.index(
  { googlePurchaseToken: 1 },
  { partialFilterExpression: { googlePurchaseToken: { $type: 'string' } } }
);
userSchema.index(
  { polarCustomerId: 1 },
  { partialFilterExpression: { polarCustomerId: { $type: 'string' } } }
);

module.exports = model('User', userSchema);
