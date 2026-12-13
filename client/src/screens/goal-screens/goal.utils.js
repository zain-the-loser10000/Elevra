/**
 * @file goal.utils.js
 * @module screens/goal-screens/goal.utils
 * @description The goal form's answers, and how they become the server's request body.
 */

/** Fields that make the server plan the open steps again. */
export const PLAN_KEYS = [
  'category',
  'timelineType',
  'customEndDate',
  'selectedDays',
  'dailyCommitment',
];

export const REMINDER_TIMES = [
  '06:00',
  '09:00',
  '12:00',
  '15:00',
  '18:00',
  '21:00',
];

export const toggle = value => list =>
  list.includes(value) ? list.filter(item => item !== value) : [...list, value];

export const blankGoal = endDate => ({
  category: null,
  title: '',
  description: '',
  assisted: false,
  timeline: '1_month',
  endDate,
  days: [],
  commitment: '30m',
  times: ['09:00'],
});

export const fromGoal = goal => ({
  category: goal.category,
  title: goal.title,
  description: goal.description ?? '',
  assisted: goal.isAiAssistedDescription,
  timeline: goal.timelineType,
  endDate: goal.endDate.slice(0, 10),
  days: goal.selectedDays,
  commitment: goal.dailyCommitment,
  times: goal.reminderTimes,
});

/** Days follow `weekdays` and times are sorted, so the same answers always give the same body. */
export const toBody = (answers, weekdays) => ({
  category: answers.category,
  title: answers.title.trim(),
  description: answers.description.trim(),
  isAiAssistedDescription: answers.assisted,
  timelineType: answers.timeline,
  customEndDate: answers.timeline === 'custom' ? answers.endDate : undefined,
  selectedDays: weekdays.filter(day => answers.days.includes(day)),
  dailyCommitment: answers.commitment,
  reminderTimes: [...answers.times].sort(),
});

/** The fields of `body` that differ from `base`. */
export const changesFrom = (body, base) =>
  Object.fromEntries(
    Object.entries(body).filter(
      ([key, value]) => JSON.stringify(value) !== JSON.stringify(base[key]),
    ),
  );
