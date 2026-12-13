/**
 * @file GoalProgress.jsx
 * @module screens/home-screen/GoalProgress
 * @description The active goals, each with the share of its roadmap tasks that is done.
 */

import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { theme } from '../../styles/Themes';
import ProgressBar from '../../utilities/custom-components/progress-bar/ProgressBar.util';

const { colors, typography } = theme;

const GoalProgress = ({ goals }) => (
  <View style={styles.card}>
    <Text style={styles.title}>Goal progress</Text>
    {goals.length === 0 && (
      <Text style={styles.detail}>No active goals yet.</Text>
    )}
    {goals.map(({ id, title, done, total }) => (
      <View key={id} style={styles.goal}>
        <View style={styles.line}>
          <Text style={styles.name} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.detail}>
            {done}/{total} steps
          </Text>
        </View>
        <ProgressBar
          progress={total ? done / total : 0}
          color={colors.primaryLight}
        />
      </View>
    ))}
  </View>
);

export default memo(GoalProgress);

const createStyles = () =>
  StyleSheet.create({
    card: {
      padding: 18,
      borderRadius: 22,
      gap: 12,
      backgroundColor: colors.white,
    },

    title: {
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 16,
    },

    goal: {
      gap: 6,
    },

    line: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },

    name: {
      flex: 1,
      color: colors.ink,
      fontFamily: typography.medium,
      fontSize: 13,
    },

    detail: {
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 12,
    },
  });

const styles = createStyles();
