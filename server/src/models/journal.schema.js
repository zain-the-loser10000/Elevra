/**
 * @file journal.schema.js
 * @module models/journalSchema
 * @description Journal entries. One entry per user, calendar date (Sunday for weekly reviews) and type.
 */

const mongoose = require('mongoose');
const {
  JOURNAL_TYPES,
  JOURNAL_TYPE_VALUES,
  JOURNAL_FIELDS,
  JOURNAL_LIMITS,
} = require('../constants/journal.constants');

/** A trimmed text field that is required for the given journal types. */
const reflection = (requiredFor) => ({
  type: String,
  trim: true,
  maxlength: [
    JOURNAL_LIMITS.FIELD_MAX,
    `Cannot exceed ${JOURNAL_LIMITS.FIELD_MAX} characters.`,
  ],
  required: [
    function () {
      return requiredFor.includes(this.journalType);
    },
    'This reflection is required.',
  ],
});

const weeklyDate = {
  type: Date,
  required: [
    function () {
      return this.journalType === JOURNAL_TYPES.WEEKLY;
    },
    'Week boundaries are required for weekly reviews.',
  ],
};

const fieldTypes = (field) =>
  JOURNAL_TYPE_VALUES.filter((type) => JOURNAL_FIELDS[type].includes(field));

const journalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    targetDate: { type: Date, required: true },
    journalType: { type: String, enum: JOURNAL_TYPE_VALUES, required: true },

    mood: reflection(fieldTypes('mood')),
    memorableMoment: reflection(fieldTypes('memorableMoment')),

    weekStart: weeklyDate,
    weekEnd: weeklyDate,
    bigWins: reflection(fieldTypes('bigWins')),
    whatCouldBeBetter: reflection(fieldTypes('whatCouldBeBetter')),
    didYouGrow: reflection(fieldTypes('didYouGrow')),

    challenges: reflection(fieldTypes('challenges')),
  },
  { timestamps: true, versionKey: false }
);

// Serves the upsert, the per-user list (newest first) and the type filter.
journalSchema.index(
  { userId: 1, targetDate: -1, journalType: 1 },
  { unique: true }
);

module.exports = mongoose.model('Journal', journalSchema);
