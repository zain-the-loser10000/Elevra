import { countPending } from '../src/navigation/tabBadges';

test('badges count only what is still pending today', () => {
  const habit = {
    status: 'active',
    startDate: '2026-12-13T00:00:00.000Z',
    endDate: '2026-12-20T00:00:00.000Z',
    selectedDays: ['sunday'],
    trackingLogs: [],
  };
  const done = {
    ...habit,
    trackingLogs: [
      { date: '2026-12-13T00:00:00.000Z', dailyScorePercentage: 100 },
    ],
  };
  const todo = (day, isCompleted) => ({
    targetDate: `${day}T00:00:00.000Z`,
    isCompleted,
  });

  expect(
    countPending(
      {
        goal: { list: [{ status: 'active' }, { status: 'completed' }] },
        habit: { list: [habit, done] },
        todo: {
          list: [
            todo('2026-12-13', false),
            todo('2026-12-13', true),
            todo('2026-12-14', false),
          ],
        },
        journal: { categories: {}, entries: {} },
      },
      '2026-12-13',
    ),
  ).toEqual({ Goals: 1, Habits: 1, Tasks: 1, Journal: 1 });
});
