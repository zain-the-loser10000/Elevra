/**
 * @file RisingStar.jsx
 * @module screens/auth-screen/RisingStar
 * @description The Elevra star as the form's progress: each finished field lights one of its four
 * points and lifts it a little higher out of the hills. When the form is ready (`complete`) it
 * reaches the top, spins once and throws off sparks. All along it floats and its glow breathes.
 * Meant as Sky's emblem: `height` and `top` are the hero's height and top inset.
 */

import React, { memo, useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  View,
  useAnimatedValue,
  useWindowDimensions,
} from 'react-native';
import { theme } from '../../styles/Themes';
import { useReduceMotion } from '../../utilities/custom-hooks/custom-reduce-motion/useReduceMotion.hook';

const { colors } = theme;

const GLOW = require('../../assets/splash/glow.png');
const SPARKLE = require('../../assets/icons/sparkle.png');
const POINTS = [
  require('../../assets/splash/point-top.png'),
  require('../../assets/splash/point-right.png'),
  require('../../assets/splash/point-bottom.png'),
  require('../../assets/splash/point-left.png'),
];
const SPARKS = Array.from({ length: 6 }, (_, i) => (Math.PI / 3) * i + 0.3);

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const RisingStar = ({ lit = 0, complete = false, height, top, enter }) => {
  const { width } = useWindowDimensions();
  const still = useReduceMotion();
  const level = useAnimatedValue(0);
  const spin = useAnimatedValue(0);
  const burst = useAnimatedValue(0);
  const bob = useAnimatedValue(0);
  const glows = useRef(POINTS.map(() => new Animated.Value(0))).current;

  const size = clamp((height - top) * 0.22, 40, 62);
  const box = size * 1.5;
  const low = height * 0.64 - box / 2;
  const high = top + (height - top) * 0.34 - box / 2;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(level, {
        toValue: complete ? 1 : (lit / POINTS.length) * 0.7,
        friction: 8,
        tension: 34,
        useNativeDriver: true,
      }),
      ...glows.map((glow, i) =>
        Animated.spring(glow, {
          toValue: i < lit ? 1 : 0,
          friction: 4,
          tension: 70,
          useNativeDriver: true,
        }),
      ),
    ]).start();
  }, [level, glows, lit, complete]);

  useEffect(() => {
    if (!complete) return;
    spin.setValue(0);
    burst.setValue(0);
    Animated.parallel([
      Animated.spring(spin, {
        toValue: 1,
        friction: 6,
        tension: 24,
        useNativeDriver: true,
      }),
      Animated.timing(burst, {
        toValue: 1,
        duration: 950,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [spin, burst, complete]);

  useEffect(() => {
    if (still) return undefined;
    const loop = Animated.loop(
      Animated.sequence(
        [1, 0].map(toValue =>
          Animated.timing(bob, {
            toValue,
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ),
      ),
    );
    loop.start();
    return () => loop.stop();
  }, [still, bob]);

  const motion = useMemo(() => {
    const glow = size * 4.6;
    return {
      box: {
        left: (width - size) / 2,
        width: size,
        height: box,
        transform: [
          {
            translateY: Animated.add(
              level.interpolate({
                inputRange: [0, 1],
                outputRange: [low, high],
              }),
              enter.interpolate({
                inputRange: [0, 1],
                outputRange: [box * 1.2, 0],
                extrapolate: 'clamp',
              }),
            ),
          },
        ],
      },
      glow: {
        width: glow,
        height: glow,
        left: (size - glow) / 2,
        top: (box - glow) / 2,
        opacity: level.interpolate({
          inputRange: [0, 1],
          outputRange: [0.25, 0.8],
        }),
        transform: [
          {
            scale: bob.interpolate({
              inputRange: [0, 1],
              outputRange: [0.92, 1.08],
            }),
          },
        ],
      },
      star: {
        transform: [
          {
            translateY: bob.interpolate({
              inputRange: [0, 1],
              outputRange: [0, -4],
            }),
          },
          {
            rotate: spin.interpolate({
              inputRange: [0, 1],
              outputRange: ['0deg', '360deg'],
            }),
          },
        ],
      },
      points: glows.map(glowValue => ({
        width: size,
        height: box,
        opacity: glowValue,
        transform: [
          {
            scale: glowValue.interpolate({
              inputRange: [0, 1],
              outputRange: [0.55, 1],
            }),
          },
        ],
      })),
      sparks: SPARKS.map(angle => ({
        left: size / 2 - 6,
        top: box / 2 - 6,
        opacity: burst.interpolate({
          inputRange: [0, 0.12, 1],
          outputRange: [0, 1, 0],
        }),
        transform: [
          {
            translateX: burst.interpolate({
              inputRange: [0, 1],
              outputRange: [0, Math.cos(angle) * size * 1.6],
            }),
          },
          {
            translateY: burst.interpolate({
              inputRange: [0, 1],
              outputRange: [0, Math.sin(angle) * size * 1.6],
            }),
          },
          {
            scale: burst.interpolate({
              inputRange: [0, 0.3, 1],
              outputRange: [0.3, 1.2, 0.4],
            }),
          },
        ],
      })),
    };
  }, [width, size, box, low, high, level, enter, bob, spin, glows, burst]);

  return (
    <Animated.View style={[styles.box, motion.box]}>
      <Animated.Image source={GLOW} style={[styles.glow, motion.glow]} />
      {motion.sparks.map((style, i) => (
        <Animated.Image
          key={i}
          source={SPARKLE}
          style={[styles.spark, style]}
        />
      ))}
      <Animated.View style={[styles.fill, motion.star]}>
        {POINTS.map((source, i) => (
          <View key={i} style={styles.fill}>
            <Image
              source={source}
              style={[styles.ghost, { width: size, height: box }]}
            />
            <Animated.Image
              source={source}
              style={[styles.point, motion.points[i]]}
            />
          </View>
        ))}
      </Animated.View>
    </Animated.View>
  );
};

export default memo(RisingStar);

const createStyles = () =>
  StyleSheet.create({
    box: {
      position: 'absolute',
      top: 0,
    },

    fill: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    },

    glow: {
      position: 'absolute',
      tintColor: colors.star,
    },

    spark: {
      position: 'absolute',
      width: 12,
      height: 12,
      tintColor: colors.star,
    },

    ghost: {
      position: 'absolute',
      tintColor: colors.white,
      opacity: 0.16,
    },

    point: {
      position: 'absolute',
    },
  });

const styles = createStyles();
