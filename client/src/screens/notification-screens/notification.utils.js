/**
 * @file notification.utils.js
 * @module screens/notification-screens/notification.utils
 * @description The list's sections and ages, and where a notification leads.
 */

import { loadGoals } from '../../redux/slices/Goal.slice';
import { loadHabits } from '../../redux/slices/Habit.slice';

/** Unread first under "New", then the rest by day. */
export const sectionsOf = (list, now = new Date()) => {
  const today = now.toDateString();
  const sections = [
    { title: 'New', data: list.filter(item => !item.isRead) },
    { title: 'Today', data: [] },
    { title: 'Earlier', data: [] },
  ];
  list
    .filter(item => item.isRead)
    .forEach(item => {
      const day = new Date(item.createdAt).toDateString();
      sections[day === today ? 1 : 2].data.push(item);
    });
  return sections.filter(section => section.data.length);
};

/** 'now', '5m', '3h', '2d' or '4w'. */
export const age = (createdAt, now = Date.now()) => {
  const minutes = Math.floor((now - new Date(createdAt)) / 60000);
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  if (minutes < 10080) return `${Math.floor(minutes / 1440)}d`;
  return `${Math.floor(minutes / 10080)}w`;
};

/**
 * Opens what a push or a list row is about. A detail screen draws nothing until its item is in
 * the store, so it loads first; a deleted one leads to its tab.
 */
export const openNotification = async (
  { type, goalId, habitId } = {},
  { navigation, dispatch },
) => {
  if (goalId) {
    const { payload } = await dispatch(loadGoals());
    if (payload?.allGoals?.some(goal => goal._id === goalId)) {
      navigation.navigate('GoalDetail', { id: goalId });
    } else {
      navigation.navigate('Main', { screen: 'Goals' });
    }
  } else if (habitId) {
    const { payload } = await dispatch(loadHabits());
    if (payload?.allHabits?.some(habit => habit._id === habitId)) {
      navigation.navigate('HabitDetail', { id: habitId });
    } else {
      navigation.navigate('Main', { screen: 'Habits' });
    }
  } else if (/^(TRIAL|PLAN)_/.test(type ?? '')) {
    navigation.navigate('Subscription');
  }
};
