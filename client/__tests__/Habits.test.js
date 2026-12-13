import {
  blankHabit,
  fromHabit,
  isDue,
  plannedDays,
  toBody,
} from '../src/screens/habit-screens/habit.utils';

const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
const habit = {
  category: 'fitness_nutrition',
  habitType: 'make',
  title: 'Walk',
  whyFactor: null,
  actionables: { stop: 'a', start: 'b', continue: 'c' },
  timelineType: 'custom',
  status: 'active',
  startDate: '2026-12-14T00:00:00.000Z',
  endDate: '2026-12-20T00:00:00.000Z',
  selectedDays: ['monday'],
  notifications: { times: ['09:00'], sound: 'ding' },
};

test('a habit is due on its days, between start and end, while active', () => {
  expect(isDue(habit, '2026-12-14')).toBe(true);
  expect(isDue(habit, '2026-12-15')).toBe(false);
  expect(isDue(habit, '2026-12-07')).toBe(false);
  expect(isDue(habit, '2026-12-28')).toBe(false);
  expect(isDue({ ...habit, status: 'paused' }, '2026-12-14')).toBe(false);
  expect(plannedDays(habit)).toBe(1);
});

test('an existing habit keeps its length, and a preset sends none', () => {
  expect(toBody(fromHabit(habit), WEEKDAYS).customDurationDays).toBe(7);
  expect(toBody(blankHabit, WEEKDAYS).customDurationDays).toBeUndefined();
});
