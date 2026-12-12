/**
 * @file HeroBadge.jsx
 * @module screens/auth-screen/HeroBadge
 * @description Emblem of the password screens: a gold orb with a PNG icon, rising like a sun in a
 * glass ring that two sparks orbit. `launch` sends it flying up out of the sky (the code is on
 * its way) and back again when it turns false; with `swapIcon`, `swapped` turns the icon over to
 * the second one (a lock opening). Meant as Sky's emblem: `height` and `top` are the hero's.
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
const ORB = [colors.star, colors.gold, colors.goldDeep];
const DIAGONAL = { start: { x: 0.15, y: 0 }, end: { x: 0.85, y: 1 } };

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const HeroBadge = ({
  icon,
  swapIcon,
  swapped = false,
  launch = false,
  height,
  top,
  enter,
}) => {
  const { width } = useWindowDimensions();
  const still = useReduceMotion();
  const orbit = useAnimatedValue(0);
  const bob = useAnimatedValue(0);
  const fly = useAnimatedValue(0);
  const flip = useAnimatedValue(swapped ? 1 : 0);

  const size = clamp((height - top) * 0.4, 78, 108);
  const ring = size * 1.55;
  const center = top + (height - top) * 0.4;

  useEffect(() => {
    if (still) return undefined;
    const loops = [
      Animated.loop(
        Animated.timing(orbit, {
          toValue: 1,
          duration: 7000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ),
      Animated.loop(
        Animated.sequence(
          [1, 0].map(toValue =>
            Animated.timing(bob, {
              toValue,
              duration: 2200,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: true,
            }),
          ),
        ),
      ),
    ];
    loops.forEach(loop => loop.start());
    return () => loops.forEach(loop => loop.stop());
  }, [still, orbit, bob]);

  useEffect(() => {
    const animation = launch
      ? Animated.timing(fly, {
          toValue: 1,
          duration: 520,
          easing: Easing.in(Easing.back(1.6)),
          useNativeDriver: true,
        })
      : Animated.spring(fly, {
          toValue: 0,
          friction: 7,
          tension: 50,
          useNativeDriver: true,
        });
    animation.start();
  }, [fly, launch]);

  useEffect(() => {
    Animated.spring(flip, {
      toValue: swapped ? 1 : 0,
      friction: 6,
      tension: 60,
      useNativeDriver: true,
    }).start();
  }, [flip, swapped]);

  const motion = useMemo(
    () => ({
      badge: {
        left: (width - ring) / 2,
        top: center - ring / 2,
        width: ring,
        height: ring,
        opacity: fly.interpolate({
          inputRange: [0, 0.6, 1],
          outputRange: [1, 1, 0],
        }),
        transform: [
          {
            translateY: Animated.add(
              Animated.add(
                enter.interpolate({
                  inputRange: [0, 0.7],
                  outputRange: [size * 0.8, 0],
                  extrapolate: 'clamp',
                }),
                fly.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -(center + ring)],
                }),
              ),
              bob.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }),
            ),
          },
          {
            scale: Animated.multiply(
              enter.interpolate({
                inputRange: [0, 0.7],
                outputRange: [0.6, 1],
                extrapolate: 'clamp',
              }),
              fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] }),
            ),
          },
        ],
      },
      glow: {
        opacity: bob.interpolate({
          inputRange: [0, 1],
          outputRange: [0.4, 0.6],
        }),
        transform: [
          {
            scale: bob.interpolate({
              inputRange: [0, 1],
              outputRange: [0.94, 1.06],
            }),
          },
        ],
      },
      orbit: {
        transform: [
          {
            rotate: orbit.interpolate({
              inputRange: [0, 1],
              outputRange: ['0deg', '360deg'],
            }),
          },
        ],
      },
      front: {
        opacity: flip.interpolate({
          inputRange: [0, 0.5, 0.51],
          outputRange: [1, 1, 0],
          extrapolate: 'clamp',
        }),
        transform: [
          { perspective: 400 },
          {
            rotateY: flip.interpolate({
              inputRange: [0, 0.5],
              outputRange: ['0deg', '90deg'],
              extrapolate: 'clamp',
            }),
          },
        ],
      },
      back: {
        opacity: flip.interpolate({
          inputRange: [0, 0.49, 0.5],
          outputRange: [0, 0, 1],
          extrapolate: 'clamp',
        }),
        transform: [
          { perspective: 400 },
          {
            rotateY: flip.interpolate({
              inputRange: [0.5, 1],
              outputRange: ['-90deg', '0deg'],
              extrapolate: 'clamp',
            }),
          },
        ],
      },
    }),
    [width, ring, center, size, enter, fly, bob, orbit, flip],
  );

  const inner = size * 0.7;
  const iconSize = size * 0.3;
  const glow = size * 3;

  return (
    <Animated.View style={[styles.badge, motion.badge]}>
      <Animated.Image
        source={GLOW}
        style={[
          styles.glow,
          {
            width: glow,
            height: glow,
            left: (ring - glow) / 2,
            top: (ring - glow) / 2,
          },
          motion.glow,
        ]}
      />
      <Animated.View
        style={[
          styles.orbit,
          { width: ring, height: ring, borderRadius: ring / 2 },
          motion.orbit,
        ]}
      >
        <Animated.Image
          source={SPARKLE}
          style={[styles.spark, { left: ring / 2 - 6 }]}
        />
        <Animated.Image
          source={SPARKLE}
          style={[styles.spark, styles.sparkSmall, { left: ring / 2 - 4 }]}
        />
      </Animated.View>
      <View
        style={[
          styles.glass,
          { width: size, height: size, borderRadius: size / 2 },
        ]}
      >
        <LinearGradient
          colors={ORB}
          {...DIAGONAL}
          style={[
            styles.orb,
            { width: inner, height: inner, borderRadius: inner / 2 },
          ]}
        >
          <Animated.Image
            source={icon}
            style={[
              styles.icon,
              { width: iconSize, height: iconSize },
              swapIcon && motion.front,
            ]}
          />
          {!!swapIcon && (
            <Animated.Image
              source={swapIcon}
              style={[
                styles.icon,
                styles.over,
                { width: iconSize, height: iconSize },
                motion.back,
              ]}
            />
          )}
        </LinearGradient>
      </View>
    </Animated.View>
  );
};

export default memo(HeroBadge);

const createStyles = () =>
  StyleSheet.create({
    badge: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
    },

    glow: {
      position: 'absolute',
      tintColor: colors.gold,
    },

    orbit: {
      position: 'absolute',
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.1)',
    },

    spark: {
      position: 'absolute',
      top: -6,
      width: 12,
      height: 12,
      tintColor: colors.star,
    },

    sparkSmall: {
      top: undefined,
      bottom: -4,
      width: 8,
      height: 8,
    },

    glass: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: tone.glassBorder,
      backgroundColor: tone.glass,
    },

    orb: {
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: '0px 10px 30px rgba(249, 192, 52, 0.45)',
    },

    icon: {
      tintColor: colors.ink,
    },

    over: {
      position: 'absolute',
    },
  });

const styles = createStyles();
