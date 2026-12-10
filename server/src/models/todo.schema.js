/**
 * @file todo.schema.js
 * @module models/todoSchema
 * @description Daily tasks and the per-session todos generated from a goal. Unfinished todos roll forward a day at a time.
 */

const mongoose = require('mongoose');
const {
  TODO_TYPES,
  TODO_TYPE_VALUES,
  TODO_LIMITS,
} = require('../constants/todo.constant');

const todoSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    // Set for GOAL todos; taskId is the matching task inside that goal.
    goalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Goal',
      default: null,
    },
    taskId: { type: mongoose.Schema.Types.ObjectId, default: null },

    todoType: {
      type: String,
      enum: TODO_TYPE_VALUES,
      default: TODO_TYPES.DAILY,
      required: true,
    },

    title: {
      type: String,
      required: [true, 'Please provide a task description.'],
      trim: true,
      maxlength: [
        TODO_LIMITS.TITLE_MAX,
        `Task description cannot exceed ${TODO_LIMITS.TITLE_MAX} characters.`,
      ],
    },

    // Calendar day (UTC midnight) the task currently sits on; moves forward on rollover.
    targetDate: { type: Date, required: true },
    originalTargetDate: { type: Date, required: true },

    isCompleted: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
    isRepeating: { type: Boolean, default: false },
    rolloverCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, versionKey: false }
);

todoSchema.index({ userId: 1, targetDate: 1, createdAt: -1 }); // list + per-day lookups
todoSchema.index({ goalId: 1, targetDate: 1 }); // goal reminders and goal cascades
todoSchema.index({ isCompleted: 1, targetDate: 1 }); // rollover sweep

module.exports = mongoose.model('Todo', todoSchema);
