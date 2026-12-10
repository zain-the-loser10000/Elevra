/**
 * @file goal.constant.js
 * @module constants/goalConstant
 * @description Goal categories, suggested templates, timelines and schedule options for the goal wizard and AI prompts.
 */

const { deepFreeze } = require('../helpers/deep-freeze.helper');

const GOAL_CATEGORIES = {
  FAMILY_RELATIONSHIPS: 'family_relationships',
  MINDFULNESS_FOCUS: 'mindfulness_focus',
  SLEEP_RECOVERY: 'sleep_recovery',
  SELF_CARE_REFLECTION: 'self_care_reflection',
  PHYSICAL_WELLNESS: 'physical_wellness',
  EMOTIONAL_RESILIENCE: 'emotional_resilience',
  BOUNDARIES_BALANCE: 'boundaries_balance',
  CUSTOM: 'custom',
};

/**
 * Predefined template titles per wellness category
 * Useful for frontend dropdowns and backend validation
 */
const GOAL_TEMPLATES = {
  [GOAL_CATEGORIES.FAMILY_RELATIONSHIPS]: [
    'Improve communication with loved ones',
    'Spend quality time with family and friends',
  ],
  [GOAL_CATEGORIES.MINDFULNESS_FOCUS]: [
    'Establish a grounding daily meditation habit',
    'Practice deep-breathing cycles during high-stress windows',
  ],
  [GOAL_CATEGORIES.SLEEP_RECOVERY]: [
    'Build a consistent, tech-free sleep hygiene routine',
    'Unwind mindfully 30 minutes before bed',
  ],
  [GOAL_CATEGORIES.SELF_CARE_REFLECTION]: [
    'Keep a daily raw emotional processing journal',
    "Carve out dedicated, guilt-free weekly 'me-time'",
  ],
  [GOAL_CATEGORIES.PHYSICAL_WELLNESS]: [
    'Maintain baseline body hydration levels',
    'Integrate low-impact mindful movement or yoga',
  ],
  [GOAL_CATEGORIES.EMOTIONAL_RESILIENCE]: [
    'Track personal mood triggers to pinpoint patterns',
    'Practice a daily active gratitude reflection session',
  ],
  [GOAL_CATEGORIES.BOUNDARIES_BALANCE]: [
    'Implement strict professional disconnect hours',
    "Say 'no' to draining commitments to guard energy",
  ],
  [GOAL_CATEGORIES.CUSTOM]: [],
};

/** Fixed-length timelines; 'custom' requires an explicit end date from the client. */
const TIMELINES = {
  '1_week': { days: 7 },
  '1_month': { months: 1 },
  '3_months': { months: 3 },
  custom: null,
};

const WEEKDAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

const DAILY_COMMITMENTS = [
  '15m',
  '30m',
  '1h',
  '2h',
  '3h',
  '4h',
  '6h',
  '8h',
  '10h',
];

/** Older app builds send these; mapped to DAILY_COMMITMENTS values. */
const LEGACY_COMMITMENTS = {
  '15_mins': '15m',
  '30_mins': '30m',
  '1_hour': '1h',
};

const GOAL_STATUS = { ACTIVE: 'active', COMPLETED: 'completed' };

const GOAL_LIMITS = {
  TITLE_MAX: 200,
  DESCRIPTION_MAX: 350,
  TASK_TITLE_MAX: 280,
  /** Upper bound on AI tasks per goal; longer plans are spread evenly over the timeline. */
  MAX_TASKS: 60,
  MAX_REMINDERS: 10,
  /** Goals a free-trial user may create per day. */
  FREE_TRIAL_DAILY_GOALS: 3,
  /** Planning horizon used when a custom end date is far away. */
  MAX_CUSTOM_DAYS: 366,
};

module.exports = deepFreeze({
  GOAL_CATEGORIES,
  GOAL_ENUM_VALUES: Object.values(GOAL_CATEGORIES),
  GOAL_TEMPLATES,
  TIMELINES,
  TIMELINE_TYPES: Object.keys(TIMELINES),
  WEEKDAYS,
  DAILY_COMMITMENTS,
  LEGACY_COMMITMENTS,
  GOAL_STATUS,
  GOAL_STATUSES: Object.values(GOAL_STATUS),
  GOAL_LIMITS,
});
