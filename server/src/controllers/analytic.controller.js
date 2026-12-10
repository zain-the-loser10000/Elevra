/**
 * @file analytic.controller.js
 * @module controllers/analyticsController
 * @description Read-only access to the snapshots the analytics worker stores, plus JSON/CSV export.
 */

const Analytics = require('../models/analytic.schema');
const AppError = require('../errors/app-error');
const { toCsv } = require('../helpers/analytics-export.helper');
const {
  ANALYTICS_TYPES,
  ANALYTICS_TYPE_VALUES,
  RANGE_DAYS,
  DEFAULT_RANGE,
} = require('../constants/analytic.constant');

const DAY_MS = 24 * 60 * 60 * 1000;
const rangeOf = (query) =>
  query.range in RANGE_DAYS ? query.range : DEFAULT_RANGE;

/**
 * Builds the handler returning the latest stored snapshot for one analytics type.
 * `data` keeps the {journals|todos|goals|habits} wrapper the app reads; the legacy
 * `<type>Analytics` key is kept alongside it.
 */
const latestSnapshot = (type, label) => async (req, res, next) => {
  try {
    const rangeMode = rangeOf(req.query);
    const snapshot = await Analytics.findOne({
      userId: req.user.userId,
      analyticsType: type,
      rangeMode,
    })
      .select('data computedAt windowStartDate windowEndDate')
      .lean();

    const legacyKey = `${type.toLowerCase()}Analytics`;
    if (!snapshot) {
      return res.status(200).json({
        success: true,
        source: 'cache_miss_fallback',
        message: `Our AI engines are currently syncing your ${rangeMode} snapshot. Please refresh shortly.`,
        [legacyKey]: null,
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      rangeEvaluated: rangeMode,
      source: 'automated_background_snapshot',
      message: `${label} loaded successfully.`,
      timestamp: snapshot.computedAt,
      window: { start: snapshot.windowStartDate, end: snapshot.windowEndDate },
      [legacyKey]: snapshot.data,
      data: snapshot.data,
    });
  } catch (error) {
    return next(error);
  }
};

exports.getGoalsAnalytics = latestSnapshot(
  ANALYTICS_TYPES.GOALS,
  'Goals performance report'
);
exports.getJournalAnalytics = latestSnapshot(
  ANALYTICS_TYPES.JOURNALS,
  'Psychological alignment trend'
);
exports.getTodoAnalytics = latestSnapshot(
  ANALYTICS_TYPES.TODOS,
  'Telemetry alignment metrics'
);
exports.getHabitAnalytics = latestSnapshot(
  ANALYTICS_TYPES.HABITS,
  'Behavioral adherence analytics'
);

/**
 * @route  GET /api/v1/analytic/export-analytics?type=goals|journals|todos|habits|all&range=...&format=json|csv
 */
exports.exportAnalyticsData = async (req, res, next) => {
  try {
    const rangeMode = rangeOf(req.query);
    const format = req.query.format === 'csv' ? 'csv' : 'json';

    const requested = String(req.query.type ?? 'all').toUpperCase();
    const scope = requested === 'ALL' ? 'ALL' : requested;
    if (scope !== 'ALL' && !ANALYTICS_TYPE_VALUES.includes(scope)) {
      throw new AppError(
        `Invalid type. Must be one of: ${ANALYTICS_TYPE_VALUES.join(', ').toLowerCase()}, all.`,
        400
      );
    }

    const filter = { userId: req.user.userId, rangeMode };
    if (scope !== 'ALL') filter.analyticsType = scope;
    const records = await Analytics.find(filter)
      .sort({ analyticsType: 1 })
      .lean();
    if (records.length === 0) {
      throw new AppError(
        `No analytics found for the ${rangeMode} window yet.`,
        404
      );
    }

    const end = new Date();
    const start = new Date(end.getTime() - RANGE_DAYS[rangeMode] * DAY_MS);
    const day = (date) => date.toISOString().slice(0, 10);
    const fileName = `${scope.toLowerCase()}_analytics_${RANGE_DAYS[rangeMode]}_days(${day(start)}_to_${day(end)}).${format}`;
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      return res.send(toCsv(records, rangeMode));
    }

    res.setHeader('Content-Type', 'application/json');
    return res.send(
      JSON.stringify(
        {
          meta: {
            app: 'Elevra Core Engine',
            exportedAt: end.toISOString(),
            timeHorizon: rangeMode,
            dateRange: `${day(start)} to ${day(end)}`,
            targetScope: scope,
          },
          analyticsPayload: records.map((record) => ({
            type: record.analyticsType,
            computedAt: record.computedAt,
            window: {
              start: record.windowStartDate,
              end: record.windowEndDate,
            },
            insights: record.data,
          })),
        },
        null,
        2
      )
    );
  } catch (error) {
    return next(error);
  }
};
