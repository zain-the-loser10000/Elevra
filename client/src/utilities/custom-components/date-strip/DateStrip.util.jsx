/**
 * @file DateStrip.util.jsx
 * @module utilities/custom-components/date-strip/DateStrip
 * @description A row of days: `history` days up to and including `today`, then `future` days
 * after it. With no future days today sits on the right; otherwise the row opens just before the
 * selected day. `isMarked(day)` puts a dot under a day. Days are 'YYYY-MM-DD'; keep `onSelect` and `isMarked` stable.
 */

import React, { memo, useCallback, useMemo, useState } from 'react';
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
const PAD = 16;
const ITEM = 56; // day width plus its side margins

const getItemLayout = (_, index) => ({
  length: ITEM,
  offset: PAD + ITEM * index,
  index,
});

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
  future = 0,
  accent = colors.plum,
  style,
}) => {
  // Past days only: newest first in an inverted list, which opens at today without scrolling.
  const days = useMemo(
    () =>
      Array.from({ length: history + future }, (_, i) =>
        addDays(today, future ? i - history + 1 : -i),
      ),
    [today, history, future],
  );
  const [first] = useState(() => Math.max(0, days.indexOf(selected) - 1));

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
      inverted={!future}
      data={days}
      renderItem={renderDay}
      keyExtractor={day => day}
      getItemLayout={getItemLayout}
      initialScrollIndex={future ? first : undefined}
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
      paddingHorizontal: PAD,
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
