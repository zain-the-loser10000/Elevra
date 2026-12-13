/**
 * @file ProgressBar.util.jsx
 * @module utilities/custom-components/progress-bar/ProgressBar
 * @description Rounded bar that springs to `progress` (0 to 1).
 */

import React, { memo, useEffect } from 'react';
import { Animated, StyleSheet, useAnimatedValue, View } from 'react-native';
import { theme } from '../../../styles/Themes';

const { colors } = theme;

const ProgressBar = ({
  progress,
  color = colors.gold,
  trackColor = colors.hairline,
  height = 8,
  style,
}) => {
  const fill = useAnimatedValue(0);

  useEffect(() => {
    Animated.spring(fill, {
      toValue: progress,
      friction: 9,
      useNativeDriver: true,
    }).start();
  }, [fill, progress]);

  return (
    <View
      style={[
        styles.track,
        { height, borderRadius: height / 2, backgroundColor: trackColor },
        style,
      ]}
    >
      <Animated.View
        style={[
          styles.fill,
          { backgroundColor: color, transform: [{ scaleX: fill }] },
        ]}
      />
    </View>
  );
};

export default memo(ProgressBar);

const createStyles = () =>
  StyleSheet.create({
    track: {
      overflow: 'hidden',
    },

    fill: {
      flex: 1,
      transformOrigin: 'left',
    },
  });

const styles = createStyles();
