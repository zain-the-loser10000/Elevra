/**
 * @file Sky.jsx
 * @module screens/auth-screen/Sky
 * @description Hero of the auth screens: a night sky over three evergreen ridges. Stars twinkle,
 * an aurora drifts, a shooting star crosses now and then and the ridges rise in on arrival.
 * `pan` (0..1) slides the ridges at different speeds, a parallax camera move, and `dawn` (0..1)
 * warms the horizon with gold. `emblem` is drawn between the far ridge and the nearer ones, so
 * it can rise from behind the hills; `children` go on top of everything.
 */

import React, { memo, useEffect, useMemo } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  useAnimatedValue,
  useWindowDimensions,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { theme } from '../../styles/Themes';
import { useReduceMotion } from '../../utilities/custom-hooks/custom-reduce-motion/useReduceMotion.hook';

const { colors, tones } = theme;
const tone = tones.auth;

const GLOW = require('../../assets/splash/glow.png');
const SPARKLE = require('../../assets/icons/sparkle.png');

// [image, height and lift above the bottom (shares of the hero), parallax shift (share of width)]
const RIDGES = [
  [require('../../assets/auth/ridge-back.png'), 0.5, 0.1, 0.05],
  [require('../../assets/auth/ridge-mid.png'), 0.36, 0.035, 0.1],
  [require('../../assets/auth/ridge-front.png'), 0.24, 0, 0.17],
];

const noise = (i, n) =>
  (((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1) + 1) % 1;

// Fixed stars: [x, y (shares of the sky), size, moment of its twinkle in the 0..1 cycle]
const STARS = Array.from({ length: 24 }, (_, i) => [
  0.03 + noise(i, 1) * 0.94,
  0.05 + noise(i, 2) * 0.5,
  1.3 + noise(i, 3) * 1.9,
  0.02 + noise(i, 4) * 0.8,
]);

// Four-point sparkles: [x, y, size, moment]
const SPARKLES = [
  [0.12, 0.2, 11, 0.1],
  [0.88, 0.13, 9, 0.45],
  [0.7, 0.4, 7, 0.75],
];

const CYCLE = 7000;
const ROW = { start: { x: 0, y: 0 }, end: { x: 1, y: 0 } };
const COMET = ['rgba(255, 255, 255, 0)', 'rgba(255, 246, 214, 0.95)'];

/** Maps the [from, to] slice of a 0..1 animation onto `outputRange`. */
const phase = (value, from, to, outputRange) =>
  value.interpolate({
    inputRange: [from, to],
    outputRange,
    extrapolate: 'clamp',
  });

const twinkle = (clock, at, low) =>
  clock.interpolate({
    inputRange: [0, at, at + 0.07, at + 0.16, 1],
    outputRange: [low, low, 1, low, low],
  });

const Sky = ({ height, pan, dawn, enter, emblem, children }) => {
  const { width } = useWindowDimensions();
  const still = useReduceMotion();
  const clock = useAnimatedValue(0);
  const drift = useAnimatedValue(0);
  const comet = useAnimatedValue(0);
  const rest = useAnimatedValue(0);
  const shift = pan ?? rest;
  const warmth = dawn ?? rest;

  useEffect(() => {
    if (still) return undefined;
    const loops = [
      Animated.loop(
        Animated.timing(clock, {
          toValue: 1,
          duration: CYCLE,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ),
      Animated.loop(
        Animated.sequence(
          [1, 0].map(toValue =>
            Animated.timing(drift, {
              toValue,
              duration: 9000,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: true,
            }),
          ),
        ),
      ),
      Animated.loop(
        Animated.sequence([
          Animated.delay(3800),
          Animated.timing(comet, {
            toValue: 1,
            duration: 1100,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(comet, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
          Animated.delay(5600),
        ]),
      ),
    ];
    loops.forEach(loop => loop.start());
    return () => loops.forEach(loop => loop.stop());
  }, [still, clock, drift, comet]);

  const motion = useMemo(() => {
    const sky = height * 0.62;
    const run = [width * 0.5, height * 0.24];

    return {
      stars: { opacity: phase(enter, 0.1, 0.7, [0, 1]) },
      star: STARS.map(([x, y, size, at]) => ({
        left: x * width,
        top: y * sky,
        width: size,
        height: size,
        borderRadius: size,
        opacity: twinkle(clock, at, 0.3),
      })),
      sparkle: SPARKLES.map(([x, y, size, at]) => ({
        left: x * width,
        top: y * sky,
        width: size,
        height: size,
        opacity: twinkle(clock, at, 0.45),
        transform: [
          { rotate: phase(clock, 0, 1, ['0deg', '90deg']) },
          {
            scale: clock.interpolate({
              inputRange: [0, at, at + 0.07, at + 0.16, 1],
              outputRange: [0.8, 0.8, 1.3, 0.8, 0.8],
            }),
          },
        ],
      })),
      auroraA: {
        transform: [
          { translateX: phase(drift, 0, 1, [-width * 0.06, width * 0.05]) },
          { translateY: phase(drift, 0, 1, [0, 14]) },
        ],
      },
      auroraB: {
        transform: [
          { translateX: phase(drift, 0, 1, [width * 0.05, -width * 0.05]) },
          { translateY: phase(drift, 0, 1, [10, -6]) },
        ],
      },
      haze: { opacity: warmth },
      comet: {
        left: width * 0.12,
        top: height * 0.1,
        opacity: comet.interpolate({
          inputRange: [0, 0.15, 0.7, 1],
          outputRange: [0, 1, 0.8, 0],
        }),
        transform: [
          { translateX: phase(comet, 0, 1, [0, run[0]]) },
          { translateY: phase(comet, 0, 1, [0, run[1]]) },
          { rotate: `${Math.atan2(run[1], run[0])}rad` },
        ],
      },
      ridges: RIDGES.map(([, , , parallax], i) => ({
        transform: [
          { translateX: phase(shift, 0, 1, [0, -width * parallax]) },
          {
            translateY: phase(enter, i * 0.1, 0.55 + i * 0.12, [
              30 + i * 16,
              0,
            ]),
          },
        ],
      })),
    };
  }, [enter, clock, drift, warmth, comet, shift, width, height]);

  // Built once per size, so a new emblem re-renders only the emblem.
  const layers = useMemo(() => {
    const ridge = i => {
      const [source, share, lift] = RIDGES[i];
      return (
        <Animated.Image
          key={i}
          source={source}
          resizeMode="stretch"
          style={[
            styles.ridge,
            {
              width: width * 1.3,
              height: height * share,
              bottom: height * lift - 1,
              tintColor: tone.ridges[i],
            },
            motion.ridges[i],
          ]}
        />
      );
    };

    return {
      back: (
        <>
          <LinearGradient colors={tone.sky} style={styles.layer} />
          <Animated.View
            style={[styles.haze, { height: height * 0.7 }, motion.haze]}
          >
            <LinearGradient colors={tone.haze} style={styles.layer} />
          </Animated.View>

          <Animated.Image
            source={GLOW}
            style={[
              styles.aurora,
              {
                width: width * 1.15,
                height: width * 1.15,
                left: -width * 0.38,
                top: -width * 0.32,
              },
              styles.auroraA,
              motion.auroraA,
            ]}
          />
          <Animated.Image
            source={GLOW}
            style={[
              styles.aurora,
              {
                width: width * 0.95,
                height: width * 0.95,
                right: -width * 0.36,
                top: height * 0.08,
              },
              styles.auroraB,
              motion.auroraB,
            ]}
          />

          <Animated.View style={[styles.layer, motion.stars]}>
            {motion.star.map((style, i) => (
              <Animated.View key={i} style={[styles.star, style]} />
            ))}
            {motion.sparkle.map((style, i) => (
              <Animated.Image
                key={i}
                source={SPARKLE}
                style={[styles.sparkle, style]}
              />
            ))}
            <Animated.View style={[styles.comet, motion.comet]}>
              <LinearGradient colors={COMET} {...ROW} style={styles.layer} />
            </Animated.View>
          </Animated.View>

          {ridge(0)}
        </>
      ),
      front: (
        <>
          {ridge(1)}
          {ridge(2)}
        </>
      ),
    };
  }, [motion, width, height]);

  return (
    <View style={[styles.hero, { height }]}>
      <View
        style={styles.layer}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {layers.back}
        {emblem}
        {layers.front}
      </View>
      {children}
    </View>
  );
};

export default memo(Sky);

const createStyles = () =>
  StyleSheet.create({
    hero: {
      overflow: 'hidden',
      backgroundColor: tone.sky[0],
    },

    layer: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    },

    haze: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
    },

    aurora: {
      position: 'absolute',
    },

    auroraA: {
      opacity: 0.55,
      tintColor: colors.plum,
    },

    auroraB: {
      opacity: 0.2,
      tintColor: colors.tealLight,
    },

    star: {
      position: 'absolute',
      backgroundColor: '#FFF6D6',
    },

    sparkle: {
      position: 'absolute',
      tintColor: colors.star,
    },

    comet: {
      position: 'absolute',
      width: 90,
      height: 2,
      borderRadius: 1,
      overflow: 'hidden',
      transformOrigin: 'right',
    },

    ridge: {
      position: 'absolute',
      left: 0,
    },
  });

const styles = createStyles();
