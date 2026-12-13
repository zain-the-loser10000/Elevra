import {
  age,
  sectionsOf,
} from '../src/screens/notification-screens/notification.utils';

const now = new Date('2026-12-13T12:00:00');

test('unread come first, the rest split into today and earlier', () => {
  const list = [
    { _id: 'a', isRead: false, createdAt: '2026-12-10T09:00:00' },
    { _id: 'b', isRead: true, createdAt: '2026-12-13T06:00:00' },
    { _id: 'c', isRead: true, createdAt: '2026-12-12T06:00:00' },
  ];
  expect(sectionsOf(list, now).map(s => [s.title, s.data[0]._id])).toEqual([
    ['New', 'a'],
    ['Today', 'b'],
    ['Earlier', 'c'],
  ]);
});

test('ages are short', () => {
  expect(age('2026-12-13T11:59:30', now)).toBe('now');
  expect(age('2026-12-13T11:55:00', now)).toBe('5m');
  expect(age('2026-12-13T09:00:00', now)).toBe('3h');
  expect(age('2026-12-01T09:00:00', now)).toBe('1w');
});
