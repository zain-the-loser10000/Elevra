/**
 * @file DateStrip.util.jsx
 * @module utilities/custom-components/date-strip/DateStrip
 * @description Scroll back through past days, today on the right. `isMarked(day)` puts a dot
 * under a day. Days are 'YYYY-MM-DD'; keep `onSelect` and `isMarked` stable.
 */

import React, { memo, useCallback, useMemo } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { theme } from '../../../styles/Themes';
import { addDays, fromDay } from './date.utils';

const { colors, typography } = theme;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const Day = memo(({ day, selected, marked, accent, onSelect }) => {
  const date = fromDay(day);

  return (
    <TouchableOpacity
      style={[styles.day, selected && { backgroundColor: accent }]}
      activeOpacity={0.7}
      onPress={() => onSelect(day)}
      accessibilityRole="button"
      accessibilityLabel={date.toDateString()}
      accessibilityState={{ selected }}
    >
      <Text style={[styles.weekday, selected && styles.selectedText]}>
        {WEEKDAYS[date.getDay()]}
      </Text>
      <Text style={[styles.number, selected && styles.selectedText]}>
        {date.getDate()}
      </Text>
      <View
        style={[
          styles.dot,
          marked && { backgroundColor: selected ? colors.white : accent },
        ]}
      />
    </TouchableOpacity>
  );
});

const DateStrip = ({
  today,
  selected,
  onSelect,
  isMarked,
  history = 120,
  accent = colors.plum,
  style,
}) => {
  // Newest first: the inverted list then starts at today without scrolling.
  const days = useMemo(
    () => Array.from({ length: history }, (_, i) => addDays(today, -i)),
    [today, history],
  );

  const renderDay = useCallback(
    ({ item }) => (
      <Day
        day={item}
        selected={item === selected}
        marked={!!isMarked?.(item)}
        accent={accent}
        onSelect={onSelect}
      />
    ),
    [selected, isMarked, accent, onSelect],
  );

  return (
    <FlatList
      horizontal
      inverted
      data={days}
      renderItem={renderDay}
      keyExtractor={day => day}
      style={[styles.strip, style]}
      contentContainerStyle={styles.content}
      showsHorizontalScrollIndicator={false}
      initialNumToRender={8}
      windowSize={5}
    />
  );
};

export default memo(DateStrip);

const createStyles = () =>
  StyleSheet.create({
    strip: {
      flexGrow: 0,
    },

    content: {
      paddingHorizontal: 16,
    },

    day: {
      width: 48,
      marginHorizontal: 4,
      paddingVertical: 8,
      alignItems: 'center',
      borderRadius: 18,
      backgroundColor: colors.white,
    },

    weekday: {
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 11,
    },

    number: {
      color: colors.ink,
      fontFamily: typography.semiBold,
      fontSize: 16,
    },

    selectedText: {
      color: colors.white,
    },

    dot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      overflow: 'hidden',
      marginTop: 2,
    },
  });

const styles = createStyles();
