import { summarize } from '../src/screens/home-screen/summary.utils';

const day = '2026-12-13'; // a Sunday
const iso = `${day}T00:00:00.000Z`;

test('counts only what belongs to today', () => {
  const habit = {
    status: 'active',
    selectedDays: ['sunday'],
    trackingLogs: [{ date: iso, dailyScorePercentage: 100 }],
  };
  const summary = summarize(
    {
      goals: [
        {
          _id: 'a',
          title: 'Run',
          status: 'active',
          tasks: [{ isCompleted: true }, { isCompleted: false }],
        },
        { _id: 'b', status: 'completed', tasks: [] },
      ],
      habits: [
        habit,
        { ...habit, trackingLogs: [] },
        { ...habit, selectedDays: ['monday'] },
        { ...habit, status: 'paused' },
      ],
      todos: [
        { targetDate: iso, isCompleted: true },
        { targetDate: iso, isCompleted: false },
        { targetDate: '2026-12-14T00:00:00.000Z', isCompleted: false },
      ],
      journals: [{ journalType: 'WEEKLY', targetDate: iso }],
    },
    day,
  );

  expect(summary).toEqual({
    goals: [{ id: 'a', title: 'Run', done: 1, total: 2 }],
    habits: { done: 1, total: 2 },
    tasks: { done: 1, total: 2 },
    journaled: false,
  });
});
