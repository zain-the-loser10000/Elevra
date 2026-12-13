/**
 * @file Tick.util.jsx
 * @module utilities/custom-components/tick/Tick
 * @description Round tick that pops in when `done`. Given `onPress(next)` it is a checkbox;
 * without it, a status mark.
 */

import React, { memo, useEffect } from 'react';
import {
  Animated,
  Image,
  StyleSheet,
  TouchableOpacity,
  useAnimatedValue,
} from 'react-native';
import { theme } from '../../../styles/Themes';

const { colors } = theme;

const CHECK = require('../../../assets/icons/check.png');
const HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

const Tick = ({
  done,
  onPress,
  label,
  color = colors.primaryLight,
  size = 24,
}) => {
  const pop = useAnimatedValue(done ? 1 : 0);

  useEffect(() => {
    Animated.spring(pop, {
      toValue: done ? 1 : 0,
      friction: 5,
      tension: 140,
      useNativeDriver: true,
    }).start();
  }, [pop, done]);

  return (
    <TouchableOpacity
      disabled={!onPress}
      activeOpacity={0.7}
      hitSlop={HIT_SLOP}
      onPress={() => onPress(!done)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={label}
      style={[
        styles.ring,
        { width: size, height: size, borderRadius: size / 2 },
        { borderColor: color },
      ]}
    >
      <Animated.View
        style={[
          styles.fill,
          { backgroundColor: color, opacity: pop, transform: [{ scale: pop }] },
        ]}
      >
        <Image
          source={CHECK}
          style={[styles.check, { width: size / 2, height: size / 2 }]}
        />
      </Animated.View>
    </TouchableOpacity>
  );
};

export default memo(Tick);

const createStyles = () =>
  StyleSheet.create({
    ring: {
      borderWidth: 2,
      overflow: 'hidden',
    },

    fill: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
    },

    check: {
      tintColor: colors.white,
    },
  });

const styles = createStyles();
