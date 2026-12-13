/**
 * @file tabBadges.js
 * @module navigation/tabBadges
 * @description What is still pending behind each tab, and the loading that keeps it known before
 * a tab is opened.
 */

import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { loadGoals } from '../redux/slices/Goal.slice';
import { loadHabits } from '../redux/slices/Habit.slice';
import { entryKey, loadJournals } from '../redux/slices/Journal.slice';
import { loadTodos } from '../redux/slices/Todo.slice';
import { isDue, logOn } from '../screens/habit-screens/habit.utils';
import { toDay } from '../utilities/custom-components/date-strip/date.utils';

/** Active goals, habits and tasks left for today, and today's journal entry if unwritten. */
export const countPending = ({ goal, habit, todo, journal }, today) => ({
  Goals: goal.list.filter(item => item.status === 'active').length,
  Habits: habit.list.filter(
    item =>
      isDue(item, today) && logOn(item, today)?.dailyScorePercentage !== 100,
  ).length,
  Tasks: todo.list.filter(
    item => !item.isCompleted && item.targetDate.slice(0, 10) <= today,
  ).length,
  Journal:
    journal.categories && !journal.entries[entryKey('DAILY', today)] ? 1 : 0,
});

const sameCounts = (a, b) => Object.keys(a).every(key => a[key] === b[key]);

export const useTabBadges = () =>
  useSelector(state => countPending(state, toDay(new Date())), sameCounts);

export const useTabData = () => {
  const dispatch = useDispatch();

  useEffect(() => {
    const load = () => {
      dispatch(loadGoals());
      dispatch(loadHabits());
      dispatch(loadTodos());
    };
    load();
    // Once only: reloading the journals would clear an entry being typed.
    dispatch(loadJournals());
    const listener = AppState.addEventListener('change', next => {
      if (next === 'active') load();
    });
    return () => listener.remove();
  }, [dispatch]);
};
