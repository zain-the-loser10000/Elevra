/**
 * @file goal.schema.js
 * @module models/goalSchema
 * @description A user's goal: wizard settings, the Gemini roadmap and its checklist tasks.
 */

const mongoose = require('mongoose');

const {
  GOAL_CATEGORIES,
  GOAL_ENUM_VALUES,
  TIMELINE_TYPES,
  WEEKDAYS,
  DAILY_COMMITMENTS,
  GOAL_STATUS,
  GOAL_STATUSES,
  GOAL_LIMITS,
} = require('../constants/goal.constant');

const taskSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxLength: GOAL_LIMITS.TASK_TITLE_MAX,
  },
  phase: { type: String, required: true, trim: true }, // e.g. "Week 1"
  isCompleted: { type: Boolean, default: false },
});

const goalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    category: {
      type: String,
      required: true,
      enum: GOAL_ENUM_VALUES,
      default: GOAL_CATEGORIES.CUSTOM,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxLength: GOAL_LIMITS.TITLE_MAX,
    },
    description: {
      type: String,
      trim: true,
      maxLength: GOAL_LIMITS.DESCRIPTION_MAX,
      default: null,
    },
    isAiAssistedDescription: { type: Boolean, default: false },

    timelineType: { type: String, required: true, enum: TIMELINE_TYPES },
    startDate: { type: Date, default: Date.now },
    endDate: { type: Date, default: null },
    selectedDays: {
      type: [{ type: String, enum: WEEKDAYS }],
      validate: [(days) => days.length > 0, 'Select at least one day.'],
    },
    dailyCommitment: { type: String, required: true, enum: DAILY_COMMITMENTS },
    reminderTimes: { type: [String], default: [] }, // "HH:MM", zero-padded

    aiGeneratedRoadmap: { type: String, default: null }, // Markdown
    tasks: { type: [taskSchema], default: [] },

    status: {
      type: String,
      enum: GOAL_STATUSES,
      default: GOAL_STATUS.ACTIVE,
    },
  },
  { timestamps: true, versionKey: false }
);

// User's goal list (newest first) and the free-trial "goals created today" count.
goalSchema.index({ userId: 1, createdAt: -1 });
// Reminder worker: active goals due at the current minute.
goalSchema.index({ status: 1, reminderTimes: 1 });

module.exports = mongoose.model('Goal', goalSchema);
