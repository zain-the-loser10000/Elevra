/**
 * @file SegmentedControl.util.jsx
 * @module utilities/custom-components/segmented-control/SegmentedControl
 * @description Tabs on a glass track with a liquid thumb. On a change the thumb's leading edge
 * springs ahead and its trailing edge catches up, so it stretches toward the new tab, thins a
 * little while stretched (like a drop of liquid) and settles. Label colors follow the thumb.
 * Everything runs on the native driver; tapping a tab calls `onChange(index)`.
 */

import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  StyleSheet,
  TouchableOpacity,
  View,
  useAnimatedValue,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { theme } from '../../../styles/Themes';

const { colors, typography, tones } = theme;

const BORDER = 1;
const LEAD = { friction: 18, tension: 260, useNativeDriver: true };
const TRAIL = { friction: 14, tension: 80, useNativeDriver: true };

const SegmentedControl = ({
  options,
  index,
  onChange,
  height = 56,
  padding = 5,
  thumbColors = [colors.star, colors.gold],
  trackColor = tones.auth.glass,
  trackBorderColor = tones.auth.glassBorder,
  activeTextColor = colors.ink,
  textColor = tones.auth.muted,
  style,
}) => {
  const [width, setWidth] = useState(0);
  const left = useAnimatedValue(index);
  const right = useAnimatedValue(index);
  const previous = useRef(index);

  useEffect(() => {
    const forward = index > previous.current;
    previous.current = index;
    Animated.parallel([
      Animated.spring(forward ? right : left, { ...LEAD, toValue: index }),
      Animated.sequence([
        Animated.delay(40),
        Animated.spring(forward ? left : right, { ...TRAIL, toValue: index }),
      ]),
    ]).start();
  }, [index, left, right]);

  const measure = useCallback(
    event => setWidth(event.nativeEvent.layout.width),
    [],
  );

  const inset = BORDER + padding;
  const thumb = height - inset * 2;
  const segment = (width - inset * 2) / options.length;
  const middle = Math.max(1, segment - thumb);

  const motion = useMemo(() => {
    const stretch = Animated.subtract(right, left);
    const center = Animated.multiply(Animated.add(left, right), 0.5);
    return {
      thumb: {
        transform: [
          {
            scaleY: stretch.interpolate({
              inputRange: [0, 1],
              outputRange: [1, 0.84],
              extrapolate: 'clamp',
            }),
          },
        ],
      },
      leftCap: {
        transform: [{ translateX: Animated.multiply(left, segment) }],
      },
      rightCap: {
        transform: [
          {
            translateX: Animated.add(
              Animated.multiply(right, segment),
              segment - thumb,
            ),
          },
        ],
      },
      middle: {
        width: middle,
        height: thumb,
        transform: [
          {
            translateX: Animated.add(
              Animated.multiply(left, segment),
              thumb / 2,
            ),
          },
          {
            scaleX: Animated.add(
              Animated.multiply(stretch, segment / middle),
              1,
            ),
          },
        ],
      },
      // Every position is listed: the native driver does not clamp colors past a range's ends.
      labels: options.map((_, i) => ({
        color: center.interpolate({
          inputRange: options.map((option, j) => j),
          outputRange: options.map((option, j) =>
            i === j ? activeTextColor : textColor,
          ),
        }),
      })),
    };
  }, [
    left,
    right,
    segment,
    thumb,
    middle,
    options,
    textColor,
    activeTextColor,
  ]);

  const cap = { width: thumb, height: thumb, borderRadius: thumb / 2 };

  return (
    <View
      accessibilityRole="tablist"
      onLayout={measure}
      style={[
        styles.track,
        {
          height,
          borderRadius: height / 2,
          backgroundColor: trackColor,
          borderColor: trackBorderColor,
        },
        style,
      ]}
    >
      {width > 0 && (
        <Animated.View
          style={[
            styles.thumb,
            { top: padding, left: padding, height: thumb },
            motion.thumb,
          ]}
        >
          <Animated.View style={[styles.piece, cap, motion.leftCap]}>
            <LinearGradient colors={thumbColors} style={styles.fill} />
          </Animated.View>
          <Animated.View style={[styles.piece, styles.middle, motion.middle]}>
            <LinearGradient colors={thumbColors} style={styles.fill} />
          </Animated.View>
          <Animated.View style={[styles.piece, cap, motion.rightCap]}>
            <LinearGradient colors={thumbColors} style={styles.fill} />
          </Animated.View>
        </Animated.View>
      )}

      {options.map((option, i) => (
        <TouchableOpacity
          key={option}
          activeOpacity={0.8}
          onPress={() => onChange(i)}
          accessibilityRole="tab"
          accessibilityLabel={option}
          accessibilityState={{ selected: i === index }}
          style={styles.option}
        >
          <Animated.Text
            numberOfLines={1}
            style={[styles.label, motion.labels[i]]}
          >
            {option}
          </Animated.Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

export default memo(SegmentedControl);

const createStyles = () =>
  StyleSheet.create({
    track: {
      flexDirection: 'row',
      borderWidth: BORDER,
    },

    thumb: {
      position: 'absolute',
      right: 0,
    },

    piece: {
      position: 'absolute',
      top: 0,
      left: 0,
      overflow: 'hidden',
    },

    middle: {
      transformOrigin: 'left',
    },

    fill: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    },

    option: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },

    label: {
      fontFamily: typography.semiBold,
      fontSize: typography.fontSize.xs,
      letterSpacing: 0.2,
    },
  });

const styles = createStyles();
