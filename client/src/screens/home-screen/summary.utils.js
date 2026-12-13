/**
 * @file summary.utils.js
 * @module screens/home-screen/summary
 * @description Today's numbers for Home, worked out from the four lists the server returns.
 */

import { fromDay } from '../../utilities/custom-components/date-strip/date.utils';

// The server's names, in Date#getDay order.
const WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

/** `today` is 'YYYY-MM-DD'; server dates are ISO strings of that day. */
export const summarize = ({ goals, habits, todos, journals }, today) => {
  const on = date => date?.slice(0, 10) === today;
  const weekday = WEEKDAYS[fromDay(today).getDay()];

  const due = habits.filter(
    habit =>
      ['active', 'completed'].includes(habit.status) &&
      habit.selectedDays.includes(weekday) &&
      (!habit.endDate || habit.endDate.slice(0, 10) >= today),
  );
  const habitsDone = due.filter(habit =>
    habit.trackingLogs.some(
      log => on(log.date) && log.dailyScorePercentage === 100,
    ),
  ).length;
  const tasks = todos.filter(todo => on(todo.targetDate));
  const tasksDone = tasks.filter(todo => todo.isCompleted).length;
  const journaled = journals.some(
    entry => entry.journalType === 'DAILY' && on(entry.targetDate),
  );

  return {
    goals: goals
      .filter(goal => goal.status === 'active')
      .map(goal => ({
        id: goal._id,
        title: goal.title,
        done: goal.tasks.filter(task => task.isCompleted).length,
        total: goal.tasks.length,
      })),
    habits: { done: habitsDone, total: due.length },
    tasks: { done: tasksDone, total: tasks.length },
    journaled,
  };
};
