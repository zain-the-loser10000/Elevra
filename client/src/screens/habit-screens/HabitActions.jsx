/**
 * @file HabitActions.jsx
 * @module screens/habit-screens/HabitActions
 * @description A day's Stop, Start and Continue rows. A tick is final. The last of the three
 * celebrates the day.
 */

import React, { memo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useDispatch } from 'react-redux';
import { tickHabit } from '../../redux/slices/Habit.slice';
import { theme } from '../../styles/Themes';
import { useCelebrate } from '../../utilities/custom-components/celebration/Celebration.util';
import { toDay } from '../../utilities/custom-components/date-strip/date.utils';
import Tick from '../../utilities/custom-components/tick/Tick.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import { words } from '../../utilities/text.utils';
import { ACTIONS, isDone, logOn } from './habit.utils';

const { colors, typography } = theme;

const TINTS = {
  stop: colors.coral,
  start: colors.primaryLight,
  continue: colors.teal,
};

const HabitActions = ({ habit, day }) => {
  const dispatch = useDispatch();
  const toast = useToast();
  const celebrate = useCelebrate();
  const [busy, setBusy] = useState(false);
  const log = logOn(habit, day);
  const future = day > toDay(new Date());

  const tick = async actionKey => {
    setBusy(true);
    try {
      const reply = await dispatch(
        tickHabit({ id: habit._id, actionKey, targetDate: day }),
      ).unwrap();
      if (reply.habit.status === 'completed') {
        celebrate(`You completed the habit “${habit.title}”.`);
      } else if (reply.dailyScorePercentage === 100) {
        celebrate(`“${habit.title}” is done for the day.`);
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.list}>
      {ACTIONS.map(action => {
        const done = isDone(log, action);
        return (
          <View key={action} style={styles.row}>
            <Tick
              done={done}
              color={TINTS[action]}
              label={habit.actionables[action]}
              onPress={done || busy || future ? undefined : () => tick(action)}
            />
            <View style={styles.body}>
              <Text style={[styles.action, { color: TINTS[action] }]}>
                {words(action)}
              </Text>
              <Text style={[styles.text, done && styles.done]}>
                {habit.actionables[action]}
              </Text>
            </View>
          </View>
        );
      })}
      {future && <Text style={styles.note}>Tick these on the day.</Text>}
    </View>
  );
};

export default memo(HabitActions);

const createStyles = () =>
  StyleSheet.create({
    list: {
      gap: 12,
    },

    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },

    body: {
      flex: 1,
    },

    action: {
      fontFamily: typography.semiBold,
      fontSize: 11,
    },

    text: {
      color: colors.ink,
      fontFamily: typography.regular,
      fontSize: 13,
      lineHeight: 19,
    },

    note: {
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 11,
    },

    done: {
      color: colors.textMuted,
      textDecorationLine: 'line-through',
    },
  });

const styles = createStyles();
