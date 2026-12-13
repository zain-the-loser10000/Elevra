/**
 * @file Chips.util.jsx
 * @module utilities/custom-components/chips/Chips
 * @description Wrapping row of choice pills. `options` are `[value, label]` pairs; `selected` is
 * a value or an array of values. Keep `onSelect` stable.
 */

import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { theme } from '../../../styles/Themes';

const { colors, typography } = theme;

const Chips = ({
  options,
  selected,
  onSelect,
  accent = colors.primaryLight,
}) => (
  <View style={styles.row}>
    {options.map(([value, label]) => {
      const on = [].concat(selected).includes(value);
      return (
        <TouchableOpacity
          key={value}
          style={[styles.chip, on && { backgroundColor: accent }]}
          activeOpacity={0.7}
          onPress={() => onSelect(value)}
          accessibilityRole="button"
          accessibilityState={{ selected: on }}
        >
          <Text style={[styles.label, on && styles.on]}>{label}</Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

export default memo(Chips);

const createStyles = () =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },

    chip: {
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 20,
      backgroundColor: colors.white,
    },

    label: {
      color: colors.ink,
      fontFamily: typography.medium,
      fontSize: 13,
    },

    on: {
      color: colors.white,
    },
  });

const styles = createStyles();
