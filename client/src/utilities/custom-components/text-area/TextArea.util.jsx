/**
 * @file TextArea.util.jsx
 * @module utilities/custom-components/text-area/TextArea
 * @description Labelled multiline input card with a character counter and an error line.
 * Extra props go to the TextInput; with `editable={false}` the counter is hidden.
 */

import React, { memo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { theme } from '../../../styles/Themes';

const { colors, typography } = theme;

const TextArea = ({
  label,
  value,
  error,
  maxLength = 150,
  accent = colors.plum,
  style,
  ...props
}) => {
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={[
        styles.card,
        focused && { borderColor: accent },
        !!error && styles.invalid,
        style,
      ]}
    >
      <Text style={[styles.label, { color: accent }]}>{label}</Text>
      <TextInput
        {...props}
        style={styles.input}
        value={value}
        maxLength={maxLength}
        multiline
        textAlignVertical="top"
        placeholderTextColor={colors.textFaint}
        cursorColor={accent}
        accessibilityLabel={label}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
      <View style={styles.footer}>
        <Text style={styles.error}>{error}</Text>
        {/* Hidden, not removed, so a read-only card keeps its height. */}
        <Text style={[styles.count, props.editable === false && styles.hidden]}>
          {value.length}/{maxLength}
        </Text>
      </View>
    </View>
  );
};

export default memo(TextArea);

const createStyles = () =>
  StyleSheet.create({
    card: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderRadius: 20,
      borderWidth: 1.5,
      borderColor: colors.white,
      backgroundColor: colors.white,
    },

    invalid: {
      borderColor: colors.error,
    },

    label: {
      fontFamily: typography.semiBold,
      fontSize: 13,
    },

    input: {
      minHeight: 40,
      padding: 0,
      marginTop: 4,
      color: colors.ink,
      fontFamily: typography.regular,
      fontSize: 14,
    },

    footer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },

    error: {
      flex: 1,
      color: colors.error,
      fontFamily: typography.regular,
      fontSize: 11,
    },

    hidden: {
      opacity: 0,
    },

    count: {
      color: colors.textFaint,
      fontFamily: typography.regular,
      fontSize: 11,
    },
  });

const styles = createStyles();
