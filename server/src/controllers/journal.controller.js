/**
 * @file journal.controller.js
 * @module controllers/journalController
 * @description Daily journal entries and weekly reviews (one per day / calendar week, final once saved).
 */

const Journal = require('../models/journal.schema');
const AppError = require('../errors/app-error');
const { assertActiveAccess } = require('../services/creation-limit.service');
const {
  JOURNAL_TYPES,
  JOURNAL_TYPE_VALUES,
  DAILY_PROMPTS,
  WEEKLY_PROMPTS,
  JOURNAL_FIELDS,
  JOURNAL_LIMITS,
} = require('../constants/journal.constants');
const {
  DAY_MS,
  badRequest,
  requireText,
  requireEnum,
  startOfUtcDay,
} = require('../helpers/validation.helper');

/** Sunday 00:00 to Saturday 23:59:59.999 (UTC) of the week containing `date`. */
const weekBoundaries = (date) => {
  const weekStart = new Date(date.getTime() - date.getUTCDay() * DAY_MS);
  return { weekStart, weekEnd: new Date(weekStart.getTime() + 7 * DAY_MS - 1) };
};

/**
 * @route  POST /api/v1/journal/create-new-journal
 * @body   { journalType?: 'DAILY'|'WEEKLY', targetDate?, ...fields of that type }
 * Saves today's (or the given day's) entry. A saved entry cannot be changed: 409 on a second save.
 */
exports.createJournal = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const body = req.body ?? {};

    const journalType = requireEnum(
      body.journalType ?? JOURNAL_TYPES.DAILY,
      JOURNAL_TYPE_VALUES.map((t) => t.toLowerCase()),
      'journal type'
    ).toUpperCase();

    const date = body.targetDate ? new Date(body.targetDate) : new Date();
    if (Number.isNaN(date.getTime()))
      throw badRequest('Invalid target date provided.');
    if (startOfUtcDay(date) > startOfUtcDay(new Date(Date.now() + DAY_MS)))
      throw badRequest('You cannot journal for a future date.');

    const fields = Object.fromEntries(
      JOURNAL_FIELDS[journalType].map((field) => [
        field,
        requireText(
          body[field],
          `The ${field} field`,
          JOURNAL_LIMITS.FIELD_MAX
        ),
      ])
    );

    let targetDate = startOfUtcDay(date);
    if (journalType === JOURNAL_TYPES.WEEKLY) {
      const { weekStart, weekEnd } = weekBoundaries(targetDate);
      Object.assign(fields, { weekStart, weekEnd });
      targetDate = weekStart; // any day of the week maps to the same document
    }

    await assertActiveAccess(userId);

    // Insert only: the upsert never touches an existing entry, and the unique index covers races.
    const result = await Journal.updateOne(
      { userId, targetDate, journalType },
      { $setOnInsert: fields },
      { upsert: true, runValidators: true }
    );
    if (!result.upsertedCount) {
      throw new AppError(
        'This entry is already saved and cannot be edited.',
        409
      );
    }
    const journal = await Journal.findById(result.upsertedId).lean();

    return res.status(200).json({
      success: true,
      message: `${journalType === JOURNAL_TYPES.WEEKLY ? 'Weekly Review' : 'Daily Journal'} saved successfully!`,
      newJournal: journal,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  GET /api/v1/journal/get-all-journals?type=DAILY|WEEKLY
 */
exports.getAllJournals = async (req, res, next) => {
  try {
    const filter = { userId: req.user.userId };
    const type = String(req.query.type ?? '').toUpperCase();
    if (JOURNAL_TYPE_VALUES.includes(type)) filter.journalType = type;

    const journals = await Journal.find(filter).sort({ targetDate: -1 }).lean();
    return res.status(200).json({
      success: true,
      message: 'Journals retrieved successfully.',
      count: journals.length,
      allJournals: journals,
    });
  } catch (error) {
    return next(error);
  }
};

const JOURNAL_CONSTANTS = Object.freeze({
  journalTypes: { ...JOURNAL_TYPES, all: JOURNAL_TYPE_VALUES },
  dailyPrompts: { ...DAILY_PROMPTS, all: Object.values(DAILY_PROMPTS) },
  weeklyPrompts: { ...WEEKLY_PROMPTS, all: Object.values(WEEKLY_PROMPTS) },
  metadata: {
    version: '1.0.0',
    description: 'Journal configuration constants for daily and weekly entries',
    characterLimit: JOURNAL_LIMITS.FIELD_MAX,
  },
});

/**
 * @route  GET /api/v1/journal/get-journals-categories
 */
exports.getJournalConstants = async (req, res, next) => {
  try {
    res.set('Cache-Control', 'private, max-age=3600');
    return res.status(200).json({
      success: true,
      message: 'Journal categories retrieved successfully.',
      journalCategories: JOURNAL_CONSTANTS,
    });
  } catch (error) {
    return next(error);
  }
};
