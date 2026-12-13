/**
 * @file notification.schema.js
 * @module models/notification
 * @description Every push sent to a user, kept for the app's notification list.
 */

const mongoose = require('mongoose');

const KEPT_SECONDS = 60 * 24 * 60 * 60; // 60 days

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: { type: String, default: 'GENERAL' },
    title: { type: String, required: true },
    body: { type: String, default: '' },
    goalId: { type: mongoose.Schema.Types.ObjectId, default: null },
    habitId: { type: mongoose.Schema.Types.ObjectId, default: null },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
);

notificationSchema.index({ userId: 1, createdAt: -1 }); // the user's list
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: KEPT_SECONDS });

module.exports = mongoose.model('Notification', notificationSchema);
