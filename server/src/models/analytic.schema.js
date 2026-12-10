/**
 * @file analytic.schema.js
 * @module models/Analytics
 * @description One stored Gemini snapshot per user, analytics type and range (the worker upserts it).
 */

const mongoose = require('mongoose');
const {
  ANALYTICS_TYPE_VALUES,
  RANGE_MODES,
} = require('../constants/analytic.constant');

const analyticsSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    analyticsType: {
      type: String,
      enum: ANALYTICS_TYPE_VALUES,
      required: true,
    },
    rangeMode: { type: String, enum: RANGE_MODES, required: true },
    windowStartDate: { type: Date, required: true },
    windowEndDate: { type: Date, required: true },

    // Only the key matching analyticsType is filled; the app reads data.<type>.
    data: {
      journals: { type: mongoose.Schema.Types.Mixed },
      todos: { type: mongoose.Schema.Types.Mixed },
      goals: { type: mongoose.Schema.Types.Mixed },
      habits: { type: mongoose.Schema.Types.Mixed },
    },
    computedAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

// Unique: the worker's upsert key, so concurrent runs can never create a second snapshot.
analyticsSchema.index(
  { userId: 1, analyticsType: 1, rangeMode: 1 },
  { unique: true }
);

module.exports = mongoose.model('Analytics', analyticsSchema);
