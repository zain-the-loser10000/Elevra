/**
 * @file analytic.constant.js
 * @module constants/analyticConstant
 * @description Analytics snapshot types and time ranges.
 */

const { deepFreeze } = require('../helpers/deep-freeze.helper');

const ANALYTICS_TYPES = {
  GOALS: 'GOALS',
  JOURNALS: 'JOURNALS',
  TODOS: 'TODOS',
  HABITS: 'HABITS',
};

/** Window length in days for each range. */
const RANGE_DAYS = { biweekly: 15, monthly: 30, quarterly: 90 };

module.exports = deepFreeze({
  ANALYTICS_TYPES,
  ANALYTICS_TYPE_VALUES: Object.values(ANALYTICS_TYPES),
  RANGE_DAYS,
  RANGE_MODES: Object.keys(RANGE_DAYS),
  DEFAULT_RANGE: 'biweekly',
});
