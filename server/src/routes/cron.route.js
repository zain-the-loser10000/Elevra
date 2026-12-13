/**
 * @file cron.route.js
 * @module routes/cronRoutes
 * @description Scheduled jobs for serverless hosting (Vercel has no long-running process for node-cron).
 * Mounted at /api/v1/cron. Callers must send `Authorization: Bearer <CRON_SECRET>`; Vercel Cron does this automatically.
 */

const crypto = require('crypto');
const express = require('express');
const AppError = require('../errors/app-error');
const {
  dispatchGoalReminders,
  dispatchHabitReminders,
  dispatchPlanReminders,
} = require('../services/notification.service');

const {
  purgeDeletedAccounts,
  restoreApprovedAccounts,
} = require('../services/account.service');
const { runAnalyticsPipeline } = require('../workers/analytic.schedular');
const { RANGE_MODES } = require('../constants/analytic.constant');

const router = express.Router();

const verifyCronSecret = (req, res, next) => {
  const secret = process.env.CRON_SECRET;
  if (!secret)
    return next(new AppError('Scheduled jobs are not configured.', 503));

  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(req.get('authorization') || '');
  const valid =
    received.length === expected.length &&
    crypto.timingSafeEqual(received, expected);
  return valid ? next() : next(new AppError('Unauthorized.', 401));
};

const sendDueReminders = async (req, res, next) => {
  try {
    const [goals, habits, plan, purge, restore] = await Promise.all([
      dispatchGoalReminders(),
      dispatchHabitReminders(),
      dispatchPlanReminders(),
      purgeDeletedAccounts(),
      restoreApprovedAccounts(),
    ]);
    return res.status(200).json({ success: true, goals, habits, plan, purge, restore });
  } catch (error) {
    return next(error);
  }
};

/** Call every minute: sends goal and habit reminders due now (and any missed in the last 5 minutes). */
router.all('/reminders', verifyCronSecret, sendDueReminders);
/** Kept so the existing cron-job.org URL keeps working. */
router.all('/goal-reminders', verifyCronSecret, sendDueReminders);

/**
 * Call every few hours: /analytics?range=biweekly. Use monthly and quarterly on their own (daily) jobs.
 * Unchanged users are skipped without calling Gemini, and a run that hits the time budget resumes next call.
 */
router.all('/analytics', verifyCronSecret, async (req, res, next) => {
  try {
    const range = String(req.query.range ?? 'biweekly');
    if (!RANGE_MODES.includes(range))
      throw new AppError(
        `range must be one of: ${RANGE_MODES.join(', ')}.`,
        400
      );
    return res
      .status(200)
      .json({ success: true, range, ...(await runAnalyticsPipeline(range)) });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
