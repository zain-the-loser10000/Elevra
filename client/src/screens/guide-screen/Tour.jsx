/**
 * @file Tour.jsx
 * @module screens/guide-screen/Tour
 * @description Coach marks over the signed-in tabs: the screen dims, a spotlight glides to the
 * next control and a card beside it says what it does.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useAnimatedValue,
  useWindowDimensions,
} from 'react-native';
import { useDispatch } from 'react-redux';
import { closeGuide } from '../../redux/slices/App.slice';
import { theme } from '../../styles/Themes';
import GradientButton from '../../utilities/custom-components/gradient-button/GradientButton.util';
import { useReduceMotion } from '../../utilities/custom-hooks/custom-reduce-motion/useReduceMotion.hook';
import { STOPS } from './tour.data';
import { targets } from './tourTargets';

const { colors, typography } = theme;

const ARROW = require('../../assets/icons/arrow-right.png');
const CHECK = require('../../assets/icons/check.png');
// Wide enough for the border around the hole to cover any screen.
const SPREAD = 1200;
const PAD = 6;
const GAP = 16;

// Where `node` is laid out inside `area`. Unlike a window measure this leaves out transforms,
// so a tab that is mid-slide (or parked to one side) still reports its resting place.
const measure = (node, area) =>
  new Promise(resolve =>
    node.measureLayout(
      area,
      (x, y, width, height) => resolve({ x, y, width, height }),
      () => resolve(null),
    ),
  );

const Tour = ({ navigation, area }) => {
  const dispatch = useDispatch();
  const window = useWindowDimensions();
  const still = useReduceMotion();
  const [index, setIndex] = useState(0);
  // Where the card sits for the current stop; null while the spotlight is on its way.
  const [spot, setSpot] = useState(null);
  const last = index === STOPS.length - 1;
  const stop = STOPS[index];

  const x = useAnimatedValue(window.width / 2);
  const y = useAnimatedValue(window.height / 2);
  const width = useAnimatedValue(0);
  const height = useAnimatedValue(0);
  const radius = useAnimatedValue(0);
  const shown = useAnimatedValue(0);
  const pulse = useAnimatedValue(0);

  const finish = useCallback(() => dispatch(closeGuide()), [dispatch]);
  const next = () => (last ? finish() : setIndex(index + 1));

  useEffect(() => {
    let cancelled = false;
    let timer;
    setSpot(null);
    shown.setValue(0);
    navigation.navigate('Main', { screen: stop.tab });

    const move = (rect, round) => {
      Animated.parallel(
        [
          [x, rect.x],
          [y, rect.y],
          [width, rect.width],
          [height, rect.height],
          [radius, round],
        ].map(([value, toValue]) =>
          Animated.timing(value, {
            toValue,
            duration: still ? 0 : 450,
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: false,
          }),
        ),
      ).start();
    };

    // A tab may still be loading: wait until the target is there and at rest.
    const find = async (tries, before) => {
      const node = targets.get(stop.target);
      const rect = stop.target && node && (await measure(node, area.current));
      if (cancelled) return;
      const rested = rect?.width && rect.x === before?.x && rect.y === before.y;
      if (stop.target && !rested && tries < 20) {
        timer = setTimeout(find, 100, tries + 1, rect);
        return;
      }
      let hole = {
        x: window.width / 2,
        y: window.height / 2,
        width: 0,
        height: 0,
      };
      if (rect?.width) {
        hole = {
          x: rect.x - PAD,
          y: rect.y - PAD,
          width: rect.width + PAD * 2,
          height: rect.height + PAD * 2,
        };
      }
      move(hole, Math.min(hole.height / 2, 24));
      setSpot(hole);
      Animated.spring(shown, {
        toValue: 1,
        delay: still ? 0 : 300,
        friction: 7,
        useNativeDriver: true,
      }).start();
    };
    timer = setTimeout(find, 300, 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    stop,
    navigation,
    area,
    still,
    window,
    x,
    y,
    width,
    height,
    radius,
    shown,
  ]);

  useEffect(() => {
    if (still) return undefined;
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1400,
        useNativeDriver: false,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [still, pulse]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        finish();
        return true;
      },
    );
    return () => subscription.remove();
  }, [finish]);

  const lit = spot?.width > 0;
  // The card goes on whichever side of the target has more room.
  const below = lit && spot.y + spot.height / 2 < window.height / 2;
  let place = { top: window.height * 0.34 };
  if (lit) {
    place = below
      ? { top: spot.y + spot.height + GAP }
      : { bottom: window.height - spot.y + GAP };
  }
  const tail = lit && {
    left: Math.min(
      window.width - 70,
      Math.max(22, spot.x + spot.width / 2 - 28),
    ),
  };

  return (
    <View
      style={styles.root}
      onStartShouldSetResponder={() => true}
      accessibilityViewIsModal
    >
      <Animated.View
        style={[
          styles.shade,
          {
            left: Animated.subtract(x, SPREAD),
            top: Animated.subtract(y, SPREAD),
            width: Animated.add(width, SPREAD * 2),
            height: Animated.add(height, SPREAD * 2),
            borderRadius: Animated.add(radius, SPREAD),
          },
        ]}
      />
      {lit && (
        <Animated.View
          style={[
            styles.ring,
            {
              left: spot.x,
              top: spot.y,
              width: spot.width,
              height: spot.height,
              borderRadius: Math.min(spot.height / 2, 24),
              opacity: pulse.interpolate({
                inputRange: [0, 0.3, 1],
                outputRange: [0, 1, 0],
              }),
              transform: [
                {
                  scale: pulse.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.12],
                  }),
                },
              ],
            },
          ]}
        />
      )}
      {spot && (
        <Animated.View
          style={[
            styles.card,
            place,
            {
              opacity: shown,
              transform: [
                {
                  translateY: shown.interpolate({
                    inputRange: [0, 1],
                    outputRange: [below ? 24 : -24, 0],
                  }),
                },
              ],
            },
          ]}
        >
          {lit && (
            <View
              style={[styles.tail, below ? styles.up : styles.down, tail]}
            />
          )}
          <Text style={styles.count}>
            {index + 1} of {STOPS.length}
          </Text>
          <Text style={styles.title} accessibilityRole="header">
            {stop.title}
          </Text>
          <Text style={styles.text}>{stop.text}</Text>
          <View style={styles.actions}>
            {!last && (
              <TouchableOpacity
                onPress={finish}
                accessibilityRole="button"
                hitSlop={12}
              >
                <Text style={styles.skip}>Skip</Text>
              </TouchableOpacity>
            )}
            <View style={styles.next}>
              <GradientButton
                title={last ? 'Done' : 'Next'}
                icon={last ? CHECK : ARROW}
                height={44}
                shine={false}
                onPress={next}
              />
            </View>
          </View>
        </Animated.View>
      )}
    </View>
  );
};

export default Tour;

const createStyles = () =>
  StyleSheet.create({
    root: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
      overflow: 'hidden',
    },

    shade: {
      position: 'absolute',
      borderWidth: SPREAD,
      borderColor: 'rgba(10, 38, 25, 0.72)',
    },

    ring: {
      position: 'absolute',
      borderWidth: 3,
      borderColor: colors.gold,
    },

    card: {
      position: 'absolute',
      left: 20,
      right: 20,
      padding: 18,
      borderRadius: 24,
      backgroundColor: colors.white,
    },

    tail: {
      position: 'absolute',
      width: 16,
      height: 16,
      backgroundColor: colors.white,
      transform: [{ rotate: '45deg' }],
    },

    up: {
      top: -7,
    },

    down: {
      bottom: -7,
    },

    count: {
      color: colors.goldInk,
      fontFamily: typography.semiBold,
      fontSize: 12,
    },

    title: {
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 20,
    },

    text: {
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 14,
      lineHeight: 21,
    },

    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: 18,
      marginTop: 14,
    },

    skip: {
      color: colors.textMuted,
      fontFamily: typography.semiBold,
      fontSize: 14,
    },

    next: {
      width: 150,
    },
  });

const styles = createStyles();
