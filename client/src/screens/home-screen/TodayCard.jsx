/**
 * @file TodayCard.jsx
 * @module screens/home-screen/TodayCard
 * @description What is due today, one named row each for habits, tasks and the journal.
 */

import React, { memo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { theme } from '../../styles/Themes';
import ProgressBar from '../../utilities/custom-components/progress-bar/ProgressBar.util';

const { colors, typography } = theme;

const GRADIENT = [colors.plum, colors.teal, colors.primaryDark];
const START = { x: 0, y: 0 };
const END = { x: 1, y: 1 };
const HABITS = require('../../assets/navigator-icons/habits.png');
const TASKS = require('../../assets/navigator-icons/tasks.png');
const JOURNAL = require('../../assets/navigator-icons/journal.png');

const count = ({ done, total }, empty) =>
  total ? `${done} of ${total} done` : empty;

const Row = ({ icon, label, value, progress }) => (
  <View style={styles.row}>
    <View style={styles.line}>
      <Image source={icon} style={styles.icon} />
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
    <ProgressBar
      progress={progress}
      color={colors.star}
      trackColor="rgba(255, 255, 255, 0.25)"
    />
  </View>
);

const TodayCard = ({ habits, tasks, journaled }) => (
  <LinearGradient colors={GRADIENT} start={START} end={END} style={styles.card}>
    <Text style={styles.title}>Today</Text>
    <Row
      icon={HABITS}
      label="Habits"
      value={count(habits, 'None due')}
      progress={habits.total ? habits.done / habits.total : 0}
    />
    <Row
      icon={TASKS}
      label="Tasks"
      value={count(tasks, 'No tasks')}
      progress={tasks.total ? tasks.done / tasks.total : 0}
    />
    <Row
      icon={JOURNAL}
      label="Daily journal"
      value={journaled ? 'Written' : 'Not written yet'}
      progress={journaled ? 1 : 0}
    />
  </LinearGradient>
);

export default memo(TodayCard);

const createStyles = () =>
  StyleSheet.create({
    card: {
      padding: 20,
      borderRadius: 26,
      gap: 14,
    },

    title: {
      color: colors.white,
      fontFamily: typography.bold,
      fontSize: 18,
    },

    row: {
      gap: 6,
    },

    line: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },

    icon: {
      width: 17,
      height: 17,
      tintColor: colors.white,
    },

    label: {
      flex: 1,
      color: colors.white,
      fontFamily: typography.medium,
      fontSize: 14,
    },

    value: {
      color: colors.star,
      fontFamily: typography.semiBold,
      fontSize: 13,
    },
  });

const styles = createStyles();
