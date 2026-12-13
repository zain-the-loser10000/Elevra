/**
 * @file habit.utils.js
 * @module screens/habit-screens/habit.utils
 * @description A habit's days and ticks, and how the form's answers become the server's request
 * body. Days are 'YYYY-MM-DD'.
 */

import {
  addDays,
  fromDay,
} from '../../utilities/custom-components/date-strip/date.utils';

export const ACTIONS = ['stop', 'start', 'continue'];

const WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];
const DAY_MS = 86400000;

export const isDone = (log, action) =>
  !!log?.[`is${action[0].toUpperCase()}${action.slice(1)}Completed`];

export const logOn = (habit, day) =>
  habit.trackingLogs.find(log => log.date.slice(0, 10) === day);

export const isScheduled = (habit, day) =>
  day >= habit.startDate.slice(0, 10) &&
  (!habit.endDate || day <= habit.endDate.slice(0, 10)) &&
  habit.selectedDays.includes(WEEKDAYS[fromDay(day).getDay()]);

export const isDue = (habit, day) =>
  habit.status === 'active' && isScheduled(habit, day);

/** Every scheduled day from the start to the end. */
export const plannedDays = habit => {
  const end = habit.endDate.slice(0, 10);
  let count = 0;
  let day = habit.startDate.slice(0, 10);
  for (; day <= end; day = addDays(day, 1)) {
    if (isScheduled(habit, day)) count += 1;
  }
  return count;
};

export const fullDays = habit =>
  habit.trackingLogs.filter(log => log.dailyScorePercentage === 100).length;

export const blankHabit = {
  category: null,
  habitType: 'make',
  title: '',
  why: '',
  actionables: { stop: '', start: '', continue: '' },
  timeline: '30_days',
  customDays: '',
  days: [],
  times: ['09:00'],
  sound: 'ding',
};

export const fromHabit = habit => ({
  category: habit.category,
  habitType: habit.habitType,
  title: habit.title,
  why: habit.whyFactor ?? '',
  actionables: habit.actionables,
  timeline: habit.timelineType,
  customDays: String(
    Math.round((new Date(habit.endDate) - new Date(habit.startDate)) / DAY_MS) +
      1,
  ),
  days: habit.selectedDays,
  times: habit.notifications.times,
  sound: habit.notifications.sound,
});

/** Days follow `weekdays` and times are sorted, so the same answers always give the same body. */
export const toBody = (answers, weekdays) => ({
  category: answers.category,
  habitType: answers.habitType,
  title: answers.title.trim(),
  whyFactor: answers.why.trim(),
  actionables: Object.fromEntries(
    ACTIONS.map(action => [action, answers.actionables[action].trim()]),
  ),
  timelineType: answers.timeline,
  customDurationDays:
    answers.timeline === 'custom' ? Number(answers.customDays) : undefined,
  selectedDays: weekdays.filter(day => answers.days.includes(day)),
  notifications: {
    isEveryDay: answers.days.length === weekdays.length,
    times: [...answers.times].sort(),
    sound: answers.sound,
  },
});
