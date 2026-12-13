import { chartData } from '../src/screens/home-screen/charts.utils';

const data = {
  goals: [
    {
      status: 'active',
      tasks: [{ isCompleted: true }, { isCompleted: false }],
    },
    { status: 'paused', tasks: [{ isCompleted: true }] },
  ],
  habits: [
    {
      startDate: '2026-12-12T00:00:00.000Z',
      endDate: '2026-12-20T00:00:00.000Z',
      selectedDays: ['saturday', 'sunday'],
      trackingLogs: [
        { date: '2026-12-13T00:00:00.000Z', dailyScorePercentage: 100 },
      ],
    },
  ],
  todos: [
    { targetDate: '2026-12-13T00:00:00.000Z', isCompleted: true },
    { targetDate: '2026-12-01T00:00:00.000Z', isCompleted: false },
    { targetDate: '2026-11-01T00:00:00.000Z', isCompleted: true },
  ],
};

test('the charts count only what falls in the range', () => {
  const { goal, habit, task, bars } = chartData(data, '2026-12-13', 15);
  expect(goal).toEqual({ done: 1, total: 2 });
  expect(habit).toEqual({ done: 1, total: 2 });
  expect(task).toEqual({ done: 1, total: 2 });
  expect(bars).toHaveLength(15);
  expect(bars[14]).toEqual({ day: '2026-12-13', habits: 1, tasks: 1 });
});

test('longer ranges group days into fewer bars that end today', () => {
  const { bars } = chartData(data, '2026-12-13', 90);
  expect(bars).toHaveLength(13);
  expect(bars[12]).toEqual({ day: '2026-12-07', habits: 1, tasks: 1 });
});
