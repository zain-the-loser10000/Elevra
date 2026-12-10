/**
 * @file habit.schema.js
 * @module models/habitSchema
 * @description A Make/Break habit with its Stop-Start-Continue triad, schedule, reminders and daily logs.
 */

const mongoose = require('mongoose');

const {
  HABIT_CATEGORY_VALUES,
  HABIT_TYPE_VALUES,
  HABIT_TIMELINES,
  WEEKDAYS,
  NOTIFICATION_SOUNDS,
  HABIT_STATUS,
  HABIT_STATUSES,
  HABIT_LIMITS,
} = require('../constants/habit.constant');

/** One calendar day (UTC midnight) of progress on the three actions. */
const dailyLogSchema = new mongoose.Schema(
  {
    date: { type: Date, required: true },
    isStopCompleted: { type: Boolean, default: false },
    isStartCompleted: { type: Boolean, default: false },
    isContinueCompleted: { type: Boolean, default: false },
    dailyScorePercentage: { type: Number, default: 0, min: 0, max: 100 }, // 0, 33, 67 or 100
  },
  { _id: false }
);

const actionable = {
  type: String,
  required: true,
  trim: true,
  maxLength: HABIT_LIMITS.ACTIONABLE_MAX,
};

const habitSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    category: { type: String, required: true, enum: HABIT_CATEGORY_VALUES },
    habitType: { type: String, required: true, enum: HABIT_TYPE_VALUES },
    title: {
      type: String,
      required: true,
      trim: true,
      maxLength: HABIT_LIMITS.TITLE_MAX,
    },
    whyFactor: {
      type: String,
      trim: true,
      maxLength: HABIT_LIMITS.WHY_MAX,
      default: null,
    },
    actionables: { stop: actionable, start: actionable, continue: actionable },
    isCustomHabit: { type: Boolean, default: false },

    timelineType: { type: String, required: true, enum: HABIT_TIMELINES },
    startDate: { type: Date, default: Date.now },
    endDate: { type: Date, default: null },
    selectedDays: {
      type: [{ type: String, enum: WEEKDAYS }],
      validate: [(days) => days.length > 0, 'Select at least one day.'],
    },

    notifications: {
      isEveryDay: { type: Boolean, default: false },
      times: { type: [String], default: [] }, // "HH:MM", zero-padded
      sound: { type: String, enum: NOTIFICATION_SOUNDS, default: 'ding' },
    },

    status: {
      type: String,
      enum: HABIT_STATUSES,
      default: HABIT_STATUS.ACTIVE,
    },
    trackingLogs: { type: [dailyLogSchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

// User's habit list (newest first) and the free-trial "habits created today" count.
habitSchema.index({ userId: 1, createdAt: -1 });
// Reminder worker: active habits due at the current minute.
habitSchema.index({ status: 1, 'notifications.times': 1 });

module.exports = mongoose.model('Habit', habitSchema);
