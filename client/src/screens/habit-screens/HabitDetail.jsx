/**
 * @file HabitDetail.jsx
 * @module screens/habit-screens/HabitDetail
 * @description One habit: its progress, reminders and any day since it started, ticked or
 * caught up on. It can be paused, edited and deleted.
 */

import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import {
  deleteHabit,
  selectHabit,
  updateHabit,
} from '../../redux/slices/Habit.slice';
import { theme } from '../../styles/Themes';
import {
  fromDay,
  toDay,
} from '../../utilities/custom-components/date-strip/date.utils';
import DateStrip from '../../utilities/custom-components/date-strip/DateStrip.util';
import CustomModal from '../../utilities/custom-components/modal/Modal.util';
import ProgressBar from '../../utilities/custom-components/progress-bar/ProgressBar.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import { words } from '../../utilities/text.utils';
import SubscreenLayout from '../profile-screens/profile-subscreens/SubscreenLayout';
import HabitActions from './HabitActions';
import { fullDays, isScheduled, logOn, plannedDays } from './habit.utils';

const { colors, typography, tones } = theme;

const TRASH = require('../../assets/icons/trash.png');
const HISTORY = 120;
const DAY_MS = 86400000;

const Action = ({ label, color = colors.ink, onPress }) => (
  <TouchableOpacity
    style={styles.action}
    onPress={onPress}
    accessibilityRole="button"
  >
    <Text style={[styles.actionText, { color }]}>{label}</Text>
  </TouchableOpacity>
);

const HabitDetail = ({ navigation, route }) => {
  const { id } = route.params;
  const dispatch = useDispatch();
  const toast = useToast();
  const habit = useSelector(selectHabit(id));
  const [today] = useState(() => toDay(new Date()));
  const [day, setDay] = useState(today);
  const [confirming, setConfirming] = useState(false);
  const close = useCallback(() => setConfirming(false), []);
  const isMarked = useCallback(
    date => logOn(habit, date)?.dailyScorePercentage === 100,
    [habit],
  );

  const run = async action => {
    try {
      const { message } = await dispatch(action).unwrap();
      toast.success(message);
      return true;
    } catch (error) {
      toast.error(error.message);
      return false;
    }
  };

  // Deleted just now: nothing to draw while the screen slides away.
  if (!habit) return null;

  const active = habit.status === 'active';
  const done = fullDays(habit);
  const planned = plannedDays(habit);
  const { times, sound } = habit.notifications;
  const age =
    Math.round(
      (fromDay(today) - fromDay(habit.startDate.slice(0, 10))) / DAY_MS,
    ) + 1;

  const remove = async () => {
    if (await run(deleteHabit(id))) navigation.goBack();
  };

  return (
    <SubscreenLayout
      title={words(habit.category)}
      background={tones.habits.background}
      onBack={navigation.goBack}
    >
      <View style={styles.card}>
        <Text style={styles.name}>{habit.title}</Text>
        {!!habit.whyFactor && (
          <Text style={styles.text}>{habit.whyFactor}</Text>
        )}
        <ProgressBar progress={done / (planned || 1)} color={colors.teal} />
        <Text style={styles.text}>
          {done} of {planned} days done · ends{' '}
          {new Date(habit.endDate).toDateString().slice(4)}
        </Text>
        <Text style={styles.text}>
          {times.length
            ? `Reminds at ${times.join(', ')} · ${words(sound)}`
            : 'No reminders'}
        </Text>
      </View>

      <View style={styles.actions}>
        {habit.status !== 'completed' && (
          <Action
            label={active ? 'Pause' : 'Resume'}
            onPress={() =>
              run(updateHabit({ id, status: active ? 'paused' : 'active' }))
            }
          />
        )}
        <Action
          label="Edit"
          onPress={() => navigation.navigate('HabitForm', { id })}
        />
        <Action
          label="Delete"
          color={colors.error}
          onPress={() => setConfirming(true)}
        />
      </View>

      <DateStrip
        today={today}
        history={Math.min(Math.max(age, 1), HISTORY)}
        selected={day}
        onSelect={setDay}
        isMarked={isMarked}
        accent={colors.teal}
        style={styles.strip}
      />
      <View style={styles.card}>
        {isScheduled(habit, day) ? (
          <HabitActions key={day} habit={habit} day={day} />
        ) : (
          <Text style={styles.text}>Not one of this habit's days.</Text>
        )}
      </View>

      <CustomModal
        visible={confirming}
        icon={TRASH}
        iconColor={colors.error}
        title="Delete this habit?"
        message="Its history is deleted too. This cannot be undone."
        onClose={close}
        confirmText="Delete"
        onConfirm={remove}
        cancelText="Cancel"
      />
    </SubscreenLayout>
  );
};

export default HabitDetail;

const createStyles = () =>
  StyleSheet.create({
    card: {
      padding: 18,
      borderRadius: 22,
      gap: 8,
      marginBottom: 12,
      backgroundColor: colors.white,
    },

    name: {
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 18,
    },

    text: {
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 12,
      lineHeight: 18,
    },

    actions: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 12,
    },

    action: {
      flex: 1,
      paddingVertical: 10,
      alignItems: 'center',
      borderRadius: 20,
      backgroundColor: colors.white,
    },

    actionText: {
      fontFamily: typography.semiBold,
      fontSize: 13,
    },

    strip: {
      marginHorizontal: -20,
      marginBottom: 12,
    },
  });

const styles = createStyles();
