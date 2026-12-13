/**
 * @file WizardParts.jsx
 * @module screens/goal-screens/WizardParts
 * @description Pieces of the goal and habit forms: stepping through them, the step bar, the mascot
 * who asks each question and the category cards.
 */

import React, {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
} from 'react';
import {
  Animated,
  BackHandler,
  Image,
  Keyboard,
  StyleSheet,
  Text,
  TouchableOpacity,
  useAnimatedValue,
  View,
} from 'react-native';
import { theme } from '../../styles/Themes';
import ProgressBar from '../../utilities/custom-components/progress-bar/ProgressBar.util';
import { words } from '../../utilities/text.utils';

const { colors, typography } = theme;

const MASCOT = require('../../assets/placeholder/avatar.png');
const SPARKLE = require('../../assets/icons/sparkle.png');
const TINTS = [
  colors.coralLight,
  colors.teal,
  colors.plum,
  colors.goldInk,
  colors.primaryLight,
];

/** The current step. Past the first one, back means the previous step, not leaving the form. */
export const useSteps = navigation => {
  const [[step, direction], setStep] = useState([0, 1]);
  const back = useCallback(() => setStep(([i]) => [i - 1, -1]), []);
  const next = useCallback(() => {
    Keyboard.dismiss();
    setStep(([i]) => [i + 1, 1]);
  }, []);

  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !step });
    if (!step) return undefined;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => listener.remove();
  }, [navigation, step, back]);

  return { step, direction, back, next };
};

/** Slides a step in from the side it comes from. Key it by the step. */
export const StepSlide = ({ direction, children }) => {
  const enter = useAnimatedValue(0);

  useLayoutEffect(() => {
    Animated.spring(enter, {
      toValue: 1,
      friction: 8,
      useNativeDriver: true,
    }).start();
  }, [enter]);

  return (
    <Animated.View
      style={{
        opacity: enter,
        transform: [
          {
            translateX: enter.interpolate({
              inputRange: [0, 1],
              outputRange: [60 * direction, 0],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
};

export const StepBar = memo(({ step, count }) => (
  <View style={styles.bar}>
    {Array.from({ length: count }, (_, i) => (
      <ProgressBar
        key={i}
        progress={i <= step ? 1 : 0}
        color={colors.primaryLight}
        trackColor={colors.white}
        style={styles.segment}
      />
    ))}
  </View>
));

export const Guide = memo(({ text }) => (
  <View style={styles.guide}>
    <Image source={MASCOT} style={styles.mascot} />
    <View style={styles.bubble}>
      <Text style={styles.question}>{text}</Text>
    </View>
  </View>
));

export const CategoryGrid = memo(({ options, selected, onSelect }) => (
  <View style={styles.grid}>
    {options.map((value, i) => {
      const tint = TINTS[i % TINTS.length];
      const on = value === selected;
      return (
        <TouchableOpacity
          key={value}
          style={[styles.card, on && { borderColor: tint }]}
          activeOpacity={0.8}
          onPress={() => onSelect(value)}
          accessibilityRole="button"
          accessibilityState={{ selected: on }}
        >
          <View style={[styles.badge, { backgroundColor: tint }]}>
            <Image source={SPARKLE} style={styles.sparkle} />
          </View>
          <Text style={styles.name}>{words(value)}</Text>
        </TouchableOpacity>
      );
    })}
  </View>
));

const createStyles = () =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      gap: 6,
      paddingHorizontal: 20,
    },

    segment: {
      flex: 1,
    },

    guide: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 16,
    },

    mascot: {
      width: 64,
      height: 64,
      borderRadius: 32,
    },

    bubble: {
      flex: 1,
      padding: 14,
      borderRadius: 20,
      borderBottomLeftRadius: 4,
      backgroundColor: colors.white,
    },

    question: {
      color: colors.ink,
      fontFamily: typography.semiBold,
      fontSize: 15,
    },

    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: 12,
    },

    card: {
      width: '48%',
      padding: 14,
      gap: 10,
      borderRadius: 22,
      borderWidth: 2,
      borderColor: colors.white,
      backgroundColor: colors.white,
    },

    badge: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },

    sparkle: {
      width: 18,
      height: 18,
      tintColor: colors.white,
    },

    name: {
      color: colors.ink,
      fontFamily: typography.medium,
      fontSize: 13,
    },
  });

const styles = createStyles();
