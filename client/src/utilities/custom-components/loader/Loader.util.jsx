/**
 * @file Loader.util.jsx
 * @module utilities/custom-components/loader/Loader
 * @description Elevra loader: the four-point star breathes and turns in the middle while a small
 * comet, a head with a fading tail, circles it on a faint orbit. Native-driven, no SVG.
 */

import React, { memo, useEffect, useMemo } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  useAnimatedValue,
} from 'react-native';
import { theme } from '../../../styles/Themes';
import { useResponsive } from '../../../utilities/custom-hooks/custom-responsive/useResponsive.hook';

const SPARKLE = require('../../../assets/icons/sparkle.png');
const SIZES = { small: 22, medium: 36, large: 52 };
// Comet: [angle behind the head in degrees, size share, opacity].
const TAIL = [
  [0, 0.2, 1],
  [-26, 0.15, 0.6],
  [-50, 0.11, 0.35],
  [-72, 0.08, 0.18],
];

const Loader = ({ color, size = 'medium', scaleUtil, style }) => {
  const { moderateScale } = useResponsive();
  const normalize = scaleUtil || moderateScale;
  const base = typeof size === 'number' ? size : SIZES[size] || SIZES.medium;
  const tint = color || theme.colors.primary;
  const spin = useAnimatedValue(0);
  const pulse = useAnimatedValue(0);

  useEffect(() => {
    const loops = [
      Animated.loop(
        Animated.timing(spin, {
          toValue: 1,
          duration: 1100,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ),
      Animated.loop(
        Animated.sequence(
          [1, 0].map(toValue =>
            Animated.timing(pulse, {
              toValue,
              duration: 550,
              easing: Easing.inOut(Easing.quad),
              useNativeDriver: true,
            }),
          ),
        ),
      ),
    ];
    loops.forEach(loop => loop.start());
    return () => loops.forEach(loop => loop.stop());
  }, [spin, pulse]);

  const look = useMemo(() => {
    const d = normalize(base);
    const star = d * 0.46;
    return {
      box: { width: d, height: d },
      track: {
        width: d,
        height: d,
        borderRadius: d / 2,
        borderWidth: Math.max(1, d * 0.04),
        borderColor: tint,
      },
      star: { width: star, height: star, tintColor: tint },
      tail: TAIL.map(([angle, share, opacity]) => {
        const dot = Math.max(2, d * share);
        const radius = (d - d * TAIL[0][1]) / 2;
        const rad = ((angle - 90) * Math.PI) / 180;
        return {
          width: dot,
          height: dot,
          borderRadius: dot / 2,
          backgroundColor: tint,
          opacity,
          left: d / 2 + Math.cos(rad) * radius - dot / 2,
          top: d / 2 + Math.sin(rad) * radius - dot / 2,
        };
      }),
    };
  }, [normalize, base, tint]);

  const motion = useMemo(
    () => ({
      orbit: {
        transform: [
          {
            rotate: spin.interpolate({
              inputRange: [0, 1],
              outputRange: ['0deg', '360deg'],
            }),
          },
        ],
      },
      star: {
        transform: [
          {
            scale: pulse.interpolate({
              inputRange: [0, 1],
              outputRange: [0.78, 1.08],
            }),
          },
          {
            rotate: spin.interpolate({
              inputRange: [0, 1],
              outputRange: ['0deg', '-90deg'],
            }),
          },
        ],
      },
    }),
    [spin, pulse],
  );

  return (
    <View
      accessibilityRole="progressbar"
      style={[styles.center, look.box, style]}
    >
      <View style={[styles.track, look.track]} />
      <Animated.Image source={SPARKLE} style={[look.star, motion.star]} />
      <Animated.View style={[styles.orbit, look.box, motion.orbit]}>
        {look.tail.map((dot, i) => (
          <View key={i} style={[styles.dot, dot]} />
        ))}
      </Animated.View>
    </View>
  );
};

export default memo(Loader);

const createStyles = () =>
  StyleSheet.create({
    center: {
      alignItems: 'center',
      justifyContent: 'center',
    },

    track: {
      position: 'absolute',
      opacity: 0.16,
    },

    orbit: {
      position: 'absolute',
      top: 0,
      left: 0,
    },

    dot: {
      position: 'absolute',
    },
  });

const styles = createStyles();
