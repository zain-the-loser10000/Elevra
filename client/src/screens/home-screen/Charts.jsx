/**
 * @file Charts.jsx
 * @module screens/home-screen/Charts
 * @description The last `days` days drawn: a donut each for goals, habits and tasks, and a bar
 * graph of the habits and tasks finished over time.
 */

import React, { memo, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSelector } from 'react-redux';
import { theme } from '../../styles/Themes';
import {
  fromDay,
  toDay,
} from '../../utilities/custom-components/date-strip/date.utils';
import Ring from '../../utilities/custom-components/ring/Ring.util';
import { chartData } from './charts.utils';

const { colors, typography } = theme;

const HEIGHT = 110;
const RINGS = [
  ['goal', 'Goal steps', colors.primaryLight],
  ['habit', 'Habit days', colors.teal],
  ['task', 'Tasks', colors.goldInk],
];
const SERIES = [
  ['habits', 'Habits', colors.teal],
  ['tasks', 'Tasks', colors.gold],
];

const label = day => fromDay(day).toDateString().slice(4, 10);

const Charts = ({ days }) => {
  const goals = useSelector(state => state.goal.list);
  const habits = useSelector(state => state.habit.list);
  const todos = useSelector(state => state.todo.list);
  const today = toDay(new Date());
  const data = useMemo(
    () => chartData({ goals, habits, todos }, today, days),
    [goals, habits, todos, today, days],
  );
  const top = Math.max(1, ...data.bars.map(bar => bar.habits + bar.tasks));
  const empty = data.bars.every(bar => !bar.habits && !bar.tasks);

  return (
    <>
      <View style={[styles.card, styles.rings]}>
        {RINGS.map(([key, name, color]) => {
          const { done, total } = data[key];
          return (
            <View
              key={key}
              style={styles.ring}
              accessible
              accessibilityLabel={`${name}: ${done} of ${total} done`}
            >
              <Ring progress={total ? done / total : 0} color={color} />
              <Text style={styles.name}>{name}</Text>
              <Text style={styles.text}>
                {done} of {total}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={styles.card}>
        <View style={styles.line}>
          <Text style={styles.title}>Finished over time</Text>
          {SERIES.map(([key, name, color]) => (
            <View key={key} style={styles.legend}>
              <View style={[styles.dot, { backgroundColor: color }]} />
              <Text style={styles.text}>{name}</Text>
            </View>
          ))}
        </View>
        <View style={styles.graph}>
          {data.bars.map(bar => (
            <View
              key={bar.day}
              style={styles.column}
              accessible
              accessibilityLabel={`${label(bar.day)}: ${bar.habits} habits, ${
                bar.tasks
              } tasks`}
            >
              {SERIES.map(([key, , color]) => (
                <View
                  key={key}
                  style={{
                    height: (bar[key] / top) * HEIGHT,
                    backgroundColor: color,
                  }}
                />
              ))}
            </View>
          ))}
        </View>
        <View style={styles.axis}>
          <Text style={styles.text}>{label(data.bars[0].day)}</Text>
          {empty && <Text style={styles.text}>Nothing finished yet</Text>}
          <Text style={styles.text}>Today</Text>
        </View>
      </View>
    </>
  );
};

export default memo(Charts);

const createStyles = () =>
  StyleSheet.create({
    card: {
      padding: 18,
      borderRadius: 22,
      gap: 12,
      backgroundColor: colors.white,
    },

    rings: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: 12,
    },

    ring: {
      flex: 1,
      alignItems: 'center',
      gap: 2,
    },

    name: {
      marginTop: 6,
      color: colors.ink,
      fontFamily: typography.semiBold,
      fontSize: 12,
    },

    text: {
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 11,
    },

    line: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },

    title: {
      flex: 1,
      color: colors.ink,
      fontFamily: typography.semiBold,
      fontSize: 15,
    },

    legend: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },

    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },

    graph: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 3,
      height: HEIGHT,
      borderBottomWidth: 1,
      borderBottomColor: colors.hairline,
    },

    column: {
      flex: 1,
      borderTopLeftRadius: 4,
      borderTopRightRadius: 4,
      overflow: 'hidden',
    },

    axis: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
  });

const styles = createStyles();
