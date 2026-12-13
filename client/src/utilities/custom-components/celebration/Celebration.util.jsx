/**
 * @file Celebration.util.jsx
 * @module utilities/custom-components/celebration/Celebration
 * @description A "Woo-hoo!" moment: confetti rains over a card with the mascot while a cheerful
 * tune plays. Wrap the app in <CelebrationProvider> (inside SafeAreaProvider), then:
 *
 *   const celebrate = useCelebrate();
 *   celebrate('You completed “Run 5k”.');
 *
 * A tap closes it, and so do a few seconds. With "reduce motion" on there is no confetti.
 */

import React, {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  useAnimatedValue,
  useWindowDimensions,
  View,
} from 'react-native';
import NativeSoundPlayer from '../../../native-modules/NativeSoundPlayer';
import { theme } from '../../../styles/Themes';
import { useReduceMotion } from '../../custom-hooks/custom-reduce-motion/useReduceMotion.hook';

const { colors, typography } = theme;

const MASCOT = require('../../../assets/placeholder/avatar.png');
const PIECES = 72;
const FALL = 3600;
const SHOWN = 4200;
const COLORS = [
  colors.gold,
  colors.coralLight,
  colors.teal,
  colors.plum,
  colors.primaryLight,
  colors.star,
  colors.lavender,
  colors.tealLight,
];

const CelebrationContext = createContext(() => {});

/** `start` and `end` are the share of the fall each piece spends on its way down. */
const makePieces = width =>
  Array.from({ length: PIECES }, (_, i) => {
    const start = Math.random() * 0.35;
    return {
      left: Math.random() * width,
      color: COLORS[i % COLORS.length],
      round: i % 3 === 0,
      start,
      end: start + 0.45 + Math.random() * 0.2,
      sway: (Math.random() - 0.5) * 120,
      turns: 1 + Math.random() * 3,
    };
  });

const Piece = memo(({ piece, fall, height }) => {
  const { left, color, round, start, end, sway, turns } = piece;
  const along = outputRange =>
    fall.interpolate({
      inputRange: [start, end],
      outputRange,
      extrapolate: 'clamp',
    });

  return (
    <Animated.View
      style={[
        round ? styles.dot : styles.strip,
        {
          left,
          backgroundColor: color,
          transform: [
            { translateY: along([-40, height + 40]) },
            {
              translateX: fall.interpolate({
                inputRange: [start, (start + end) / 2, end],
                outputRange: [0, sway, -sway / 2],
                extrapolate: 'clamp',
              }),
            },
            { rotate: along(['0deg', `${turns * 360}deg`]) },
            { rotateX: along(['0deg', `${turns * 540}deg`]) },
          ],
        },
      ]}
    />
  );
});

const Confetti = memo(({ fall }) => {
  const { width, height } = useWindowDimensions();
  const [pieces] = useState(() => makePieces(width));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((piece, i) => (
        <Piece key={i} piece={piece} fall={fall} height={height} />
      ))}
    </View>
  );
});

const Moment = ({ message, onDone }) => {
  const still = useReduceMotion();
  const show = useAnimatedValue(0);
  const fall = useAnimatedValue(0);
  const wiggle = useAnimatedValue(0);

  const close = useCallback(() => {
    Animated.timing(show, {
      toValue: 0,
      duration: 220,
      useNativeDriver: true,
    }).start(onDone);
  }, [show, onDone]);

  useEffect(() => {
    NativeSoundPlayer?.play('celebrate');
    AccessibilityInfo.announceForAccessibility(`Woo-hoo! ${message}`);
    const swing = toValue =>
      Animated.timing(wiggle, {
        toValue,
        duration: 160,
        useNativeDriver: true,
      });
    Animated.parallel([
      Animated.spring(show, {
        toValue: 1,
        friction: 6,
        tension: 80,
        useNativeDriver: true,
      }),
      Animated.timing(fall, {
        toValue: 1,
        duration: FALL,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
      Animated.loop(Animated.sequence([swing(1), swing(-1), swing(0)]), {
        iterations: 3,
      }),
    ]).start();
    const timer = setTimeout(close, SHOWN);
    return () => clearTimeout(timer);
  }, [show, fall, wiggle, message, close]);

  return (
    <Pressable
      style={styles.root}
      onPress={close}
      accessibilityRole="button"
      accessibilityLabel="Close"
    >
      <Animated.View style={[styles.backdrop, { opacity: show }]} />
      <Animated.View
        style={[
          styles.card,
          {
            opacity: show,
            transform: [
              {
                scale: show.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.6, 1],
                }),
              },
            ],
          },
        ]}
      >
        <Animated.Image
          source={MASCOT}
          style={[
            styles.mascot,
            {
              transform: [
                {
                  rotate: wiggle.interpolate({
                    inputRange: [-1, 1],
                    outputRange: ['-12deg', '12deg'],
                  }),
                },
              ],
            },
          ]}
        />
        <Text style={styles.title}>Woo-hoo!</Text>
        <Text style={styles.message}>{message}</Text>
      </Animated.View>
      {!still && <Confetti fall={fall} />}
    </Pressable>
  );
};

export const CelebrationProvider = ({ children }) => {
  const [moment, setMoment] = useState(null);
  const celebrate = useCallback(
    message => setMoment({ id: Date.now(), message }),
    [],
  );
  const done = useCallback(() => setMoment(null), []);

  return (
    <CelebrationContext.Provider value={celebrate}>
      {children}
      {moment && (
        <Moment key={moment.id} message={moment.message} onDone={done} />
      )}
    </CelebrationContext.Provider>
  );
};

export const useCelebrate = () => useContext(CelebrationContext);

const createStyles = () =>
  StyleSheet.create({
    root: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 28,
    },

    backdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: 'rgba(10, 38, 25, 0.45)',
    },

    card: {
      width: '100%',
      maxWidth: 360,
      alignItems: 'center',
      paddingHorizontal: 24,
      paddingBottom: 28,
      borderRadius: 28,
      backgroundColor: colors.white,
    },

    mascot: {
      width: 120,
      height: 120,
      marginTop: -60,
      borderRadius: 60,
      borderWidth: 4,
      borderColor: colors.white,
    },

    title: {
      marginTop: 12,
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 30,
    },

    message: {
      marginTop: 6,
      textAlign: 'center',
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 14,
      lineHeight: 21,
    },

    strip: {
      position: 'absolute',
      top: 0,
      width: 8,
      height: 14,
      borderRadius: 2,
    },

    dot: {
      position: 'absolute',
      top: 0,
      width: 9,
      height: 9,
      borderRadius: 5,
    },
  });

const styles = createStyles();
