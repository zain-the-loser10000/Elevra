/**
 * @file TodoRow.jsx
 * @module screens/task-screens/TodoRow
 * @description One task: its tick and title, the goal a goal step belongs to, and a red flag
 * once it is `late` by some days. `onDelete` adds a delete button.
 */

import React, { memo } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { theme } from '../../styles/Themes';
import Tick from '../../utilities/custom-components/tick/Tick.util';

const { colors, typography } = theme;

const TRASH = require('../../assets/icons/trash.png');
const FLAG = require('../../assets/icons/flag.png');
const HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 12 };

const TodoRow = ({ todo, goal, late, onToggle, onDelete }) => (
  <View style={[styles.row, late > 0 && styles.outstanding]}>
    <Tick
      done={todo.isCompleted}
      label={todo.title}
      color={colors.goldInk}
      onPress={value => onToggle(todo, value)}
    />
    <View style={styles.body}>
      {!!goal && (
        <Text style={styles.goal} numberOfLines={1}>
          {goal}
        </Text>
      )}
      <Text style={[styles.title, todo.isCompleted && styles.done]}>
        {todo.title}
      </Text>
      {late > 0 && (
        <View style={styles.flag}>
          <Image source={FLAG} style={styles.flagIcon} />
          <Text style={styles.late}>
            Outstanding · {late} {late > 1 ? 'days' : 'day'}
          </Text>
        </View>
      )}
    </View>
    {!!onDelete && (
      <TouchableOpacity
        hitSlop={HIT_SLOP}
        onPress={() => onDelete(todo)}
        accessibilityRole="button"
        accessibilityLabel={`Delete ${todo.title}`}
      >
        <Image source={TRASH} style={styles.trash} />
      </TouchableOpacity>
    )}
  </View>
);

export default memo(TodoRow);

const createStyles = () =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 14,
      borderRadius: 20,
      backgroundColor: colors.white,
    },

    body: {
      flex: 1,
      gap: 2,
    },

    goal: {
      color: colors.primaryLight,
      fontFamily: typography.medium,
      fontSize: 11,
    },

    title: {
      color: colors.ink,
      fontFamily: typography.medium,
      fontSize: 14,
      lineHeight: 20,
    },

    done: {
      color: colors.textMuted,
      textDecorationLine: 'line-through',
    },

    outstanding: {
      borderWidth: 1.5,
      borderColor: colors.error,
    },

    flag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },

    flagIcon: {
      width: 12,
      height: 12,
      tintColor: colors.error,
    },

    late: {
      color: colors.error,
      fontFamily: typography.medium,
      fontSize: 11,
    },

    trash: {
      width: 18,
      height: 18,
      tintColor: colors.textMuted,
    },
  });

const styles = createStyles();
