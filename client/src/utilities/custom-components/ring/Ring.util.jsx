/**
 * @file Ring.util.jsx
 * @module utilities/custom-components/ring/Ring
 * @description Donut chart of one share, `progress` from 0 to 1, with its percentage in the
 * middle. The arc sweeps to each new value.
 */

import React, { memo, useEffect } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  useAnimatedValue,
  View,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { theme } from '../../../styles/Themes';

const { colors, typography } = theme;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const Ring = ({ progress, color, size = 84, stroke = 10 }) => {
  const value = useAnimatedValue(0);
  const radius = (size - stroke) / 2;
  const length = 2 * Math.PI * radius;
  const circle = {
    cx: size / 2,
    cy: size / 2,
    r: radius,
    strokeWidth: stroke,
    fill: 'none',
  };

  useEffect(() => {
    Animated.timing(value, {
      toValue: progress,
      duration: 800,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [value, progress]);

  return (
    <View style={[styles.ring, { width: size, height: size }]}>
      <Svg width={size} height={size} style={styles.turned}>
        <Circle {...circle} stroke={color} strokeOpacity={0.15} />
        {progress > 0 && (
          <AnimatedCircle
            {...circle}
            stroke={color}
            strokeLinecap="round"
            strokeDasharray={length}
            strokeDashoffset={value.interpolate({
              inputRange: [0, 1],
              outputRange: [length, 0],
            })}
          />
        )}
      </Svg>
      <Text style={styles.percent}>{Math.round(progress * 100)}%</Text>
    </View>
  );
};

export default memo(Ring);

const createStyles = () =>
  StyleSheet.create({
    ring: {
      alignItems: 'center',
      justifyContent: 'center',
    },

    turned: {
      position: 'absolute',
      transform: [{ rotate: '-90deg' }],
    },

    percent: {
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 16,
    },
  });

const styles = createStyles();
