/**
 * @file Checkbox.util.jsx
 * @module utilities/custom-components/checkbox/Checkbox
 * @description Labeled checkbox: the box fills with gold and its PNG tick springs in while a ring
 * ripples out. Parts of the label listed in `accent` (link-like words) take the accent color.
 */

import React, { memo, useEffect, useMemo } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useAnimatedValue,
} from 'react-native';
import { theme } from '../../../styles/Themes';

const { colors, typography, tones } = theme;
const tone = tones.auth;

const CHECK = require('../../../assets/icons/check.png');
const NONE = [];

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Splits `label` into [text, isAccent] parts. */
const highlight = (label, accent) => {
  if (!accent.length) return [[label, false]];
  const pattern = new RegExp(`(${accent.map(escape).join('|')})`);
  return label
    .split(pattern)
    .filter(Boolean)
    .map(part => [part, accent.includes(part)]);
};

const Checkbox = ({
  checked,
  onChange,
  label,
  accent = NONE,
  onAccentPress,
  error = '',
  icon = CHECK,
  accentColor = colors.gold,
  checkColor = colors.ink,
  errorColor = tone.error,
  borderColor = 'rgba(255, 255, 255, 0.28)',
  boxColor = tone.field,
  textColor = tone.muted,
}) => {
  const pop = useAnimatedValue(checked ? 1 : 0);
  const ripple = useAnimatedValue(1);

  useEffect(() => {
    Animated.spring(pop, {
      toValue: checked ? 1 : 0,
      friction: 5,
      tension: 120,
      useNativeDriver: true,
    }).start();
    if (!checked) return;
    ripple.setValue(0);
    Animated.timing(ripple, {
      toValue: 1,
      duration: 550,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [pop, ripple, checked]);

  const parts = useMemo(() => highlight(label, accent), [label, accent]);

  const motion = useMemo(
    () => ({
      fill: {
        opacity: pop.interpolate({
          inputRange: [0, 0.4],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        }),
        transform: [{ scale: pop }],
      },
      tick: {
        transform: [
          {
            rotate: pop.interpolate({
              inputRange: [0, 1],
              outputRange: ['-45deg', '0deg'],
            }),
          },
        ],
      },
      ripple: {
        opacity: ripple.interpolate({
          inputRange: [0, 1],
          outputRange: [0.7, 0],
        }),
        transform: [
          {
            scale: ripple.interpolate({
              inputRange: [0, 1],
              outputRange: [1, 2],
            }),
          },
        ],
      },
    }),
    [pop, ripple],
  );

  let ring = borderColor;
  if (checked) ring = accentColor;
  else if (error) ring = errorColor;

  return (
    <View>
      <TouchableOpacity
        style={styles.row}
        activeOpacity={0.7}
        onPress={() => onChange(!checked)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={label}
      >
        <View>
          <Animated.View
            style={[styles.ripple, { borderColor: accentColor }, motion.ripple]}
          />
          <View
            style={[
              styles.box,
              { borderColor: ring, backgroundColor: boxColor },
            ]}
          >
            <Animated.View
              style={[
                styles.fill,
                { backgroundColor: accentColor },
                motion.fill,
              ]}
            >
              <Animated.Image
                source={icon}
                style={[styles.tick, { tintColor: checkColor }, motion.tick]}
              />
            </Animated.View>
          </View>
        </View>
        <Text style={[styles.label, { color: textColor }]}>
          {parts.map(([text, on], i) =>
            on ? (
              <Text
                key={i}
                style={[styles.accent, { color: accentColor }]}
                onPress={onAccentPress && (() => onAccentPress(text))}
                accessibilityRole={onAccentPress && 'link'}
              >
                {text}
              </Text>
            ) : (
              text
            ),
          )}
        </Text>
      </TouchableOpacity>
      <Text style={[styles.message, { color: errorColor }]}>{error}</Text>
    </View>
  );
};

export default memo(Checkbox);

const SIZE = 18;

const createStyles = () =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },

    box: {
      width: SIZE,
      height: SIZE,
      borderWidth: 1.5,
      borderRadius: 8,
      overflow: 'hidden',
    },

    ripple: {
      position: 'absolute',
      width: SIZE,
      height: SIZE,
      borderWidth: 2,
      borderRadius: 8,
    },

    fill: {
      position: 'absolute',
      top: -1.5,
      left: -1.5,
      width: SIZE,
      height: SIZE,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },

    tick: {
      width: 14,
      height: 14,
    },

    label: {
      flex: 1,
      fontFamily: typography.regular,
      fontSize: typography.fontSize.caption,
      lineHeight: 20,
    },

    accent: {
      fontFamily: typography.semiBold,
    },

    message: {
      minHeight: 22,
      marginTop: 4,
      marginBottom: 8,
      paddingHorizontal: 4,
      fontFamily: typography.medium,
      fontSize: typography.fontSize.caption,
    },
  });

const styles = createStyles();
