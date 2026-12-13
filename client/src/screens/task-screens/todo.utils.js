/**
 * @file todo.utils.js
 * @module screens/task-screens/todo.utils
 * @description An open task left over from an earlier day is outstanding.
 */

import { fromDay } from '../../utilities/custom-components/date-strip/date.utils';

const DAY_MS = 86400000;

/** Days since the task was first due, or 0 when it is done or not late. */
export const daysLate = (todo, today) => {
  const due = todo.originalTargetDate?.slice(0, 10);
  if (todo.isCompleted || !due || due >= today) return 0;
  return Math.round((fromDay(today) - fromDay(due)) / DAY_MS);
};
