/**
 * @file charts.utils.js
 * @module screens/home-screen/charts
 * @description The charts' numbers for the last `days` days, today included, worked out from the
 * user's own lists. Days are 'YYYY-MM-DD'.
 */

import { addDays } from '../../utilities/custom-components/date-strip/date.utils';
import { isScheduled, logOn } from '../habit-screens/habit.utils';

// A bar is a day, two days or a week, so that there are never too many to read.
const BAR_DAYS = { 15: 1, 30: 2, 90: 7 };

const isFull = log => log?.dailyScorePercentage === 100;

export const chartData = ({ goals, habits, todos }, today, days) => {
  const dates = Array.from({ length: days }, (_, i) =>
    addDays(today, i - days + 1),
  );
  const size = BAR_DAYS[days];
  const bars = Array.from({ length: Math.ceil(days / size) }, (_, i) => ({
    day: dates[Math.max(0, days - (i + 1) * size)],
    habits: 0,
    tasks: 0,
  })).reverse();
  const barOf = i => bars[bars.length - 1 - Math.floor((days - 1 - i) / size)];
  const index = new Map(dates.map((day, i) => [day, i]));

  const habit = { done: 0, total: 0 };
  habits.forEach(item => {
    dates.forEach((day, i) => {
      const full = isFull(logOn(item, day));
      if (full) barOf(i).habits += 1;
      if (isScheduled(item, day)) {
        habit.total += 1;
        if (full) habit.done += 1;
      }
    });
  });

  const task = { done: 0, total: 0 };
  todos.forEach(item => {
    const i = index.get(item.targetDate.slice(0, 10));
    if (i === undefined) return;
    task.total += 1;
    if (item.isCompleted) {
      task.done += 1;
      barOf(i).tasks += 1;
    }
  });

  const steps = goals
    .filter(goal => ['active', 'completed'].includes(goal.status))
    .flatMap(goal => goal.tasks);
  const goal = {
    done: steps.filter(step => step.isCompleted).length,
    total: steps.length,
  };

  return { goal, habit, task, bars };
};
