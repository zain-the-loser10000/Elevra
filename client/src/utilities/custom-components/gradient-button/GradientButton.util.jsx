/**
 * @file GradientButton.util.jsx
 * @module utilities/custom-components/gradient-button/GradientButton
 * @description Pill button with a gradient fill, a glossy top, a sheen of light that sweeps across
 * it every few seconds, a PNG icon in a round chip and a press that sinks in. `title` and `icon`
 * may be arrays with an Animated `progress` (in items; `index` is the current one): the label
 * rolls like a slot machine and the icon turns over between them. While `loading` a loader takes
 * their place. Every color and size is a prop.
 */

import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  TouchableOpacity,
  View,
  useAnimatedValue,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { theme } from '../../../styles/Themes';
import { useReduceMotion } from '../../custom-hooks/custom-reduce-motion/useReduceMotion.hook';
import Loader from '../loader/Loader.util';

const { colors, typography } = theme;

const ARROW = require('../../../assets/icons/arrow-right.png');
const DIAGONAL = { start: { x: 0, y: 0 }, end: { x: 1, y: 1 } };
const ROW = { start: { x: 0, y: 0.5 }, end: { x: 1, y: 0.5 } };
const GLOSS = ['rgba(255, 255, 255, 0.38)', 'rgba(255, 255, 255, 0)'];
const SHEEN = [
  'rgba(255, 255, 255, 0)',
  'rgba(255, 255, 255, 0.65)',
  'rgba(255, 255, 255, 0)',
];
const SHEEN_WIDTH = 64;
const LINE = 24;

const layer = (progress, i, outputRange) =>
  progress.interpolate({
    inputRange: [i - 1, i, i + 1],
    outputRange,
    extrapolate: 'clamp',
  });

const GradientButton = ({
  title,
  icon = ARROW,
  progress,
  index = 0,
  onPress,
  loading = false,
  disabled = false,
  gradient = [colors.star, colors.gold, colors.goldDeep],
  textColor = colors.ink,
  chipColor = colors.ink,
  iconColor = colors.star,
  glowColor = 'rgba(249, 192, 52, 0.38)',
  height = 60,
  shine = true,
  style,
  textStyle,
}) => {
  const titles = useMemo(() => [].concat(title), [title]);
  const icons = useMemo(() => [].concat(icon), [icon]);
  const still = useReduceMotion();
  const press = useAnimatedValue(0);
  const sweep = useAnimatedValue(0);
  const busy = useAnimatedValue(loading ? 1 : 0);
  const [width, setWidth] = useState(0);
  const inactive = disabled || loading;

  useEffect(() => {
    if (!shine || still || inactive || !width) return undefined;
    sweep.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(2400),
        Animated.timing(sweep, {
          toValue: 1,
          duration: 950,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(sweep, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [shine, still, inactive, width, sweep]);

  useEffect(() => {
    Animated.timing(busy, {
      toValue: loading ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [busy, loading]);

  const pressIn = useCallback(
    () =>
      Animated.spring(press, {
        toValue: 1,
        friction: 7,
        tension: 220,
        useNativeDriver: true,
      }).start(),
    [press],
  );

  const pressOut = useCallback(
    () =>
      Animated.spring(press, {
        toValue: 0,
        friction: 4,
        tension: 160,
        useNativeDriver: true,
      }).start(),
    [press],
  );

  const measure = useCallback(
    event => setWidth(event.nativeEvent.layout.width),
    [],
  );

  const chip = height - 12;
  const rolling = Boolean(progress) && titles.length > 1;
  const turning = Boolean(progress) && icons.length > 1;

  const motion = useMemo(
    () => ({
      button: {
        transform: [
          {
            scale: press.interpolate({
              inputRange: [0, 1],
              outputRange: [1, 0.965],
            }),
          },
        ],
      },
      sheen: {
        transform: [
          {
            translateX: sweep.interpolate({
              inputRange: [0, 1],
              outputRange: [-SHEEN_WIDTH * 2, width + SHEEN_WIDTH],
            }),
          },
          { rotate: '20deg' },
        ],
      },
      content: {
        opacity: busy.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
      },
      loader: { opacity: busy },
      labels: titles.map((_, i) =>
        rolling
          ? {
              opacity: layer(progress, i, [0, 1, 0]),
              transform: [{ translateY: layer(progress, i, [LINE, 0, -LINE]) }],
            }
          : null,
      ),
      icons: icons.map((_, i) =>
        turning
          ? {
              opacity: progress.interpolate({
                inputRange: [i - 0.5, i, i + 0.5],
                outputRange: [0, 1, 0],
                extrapolate: 'clamp',
              }),
              transform: [
                { rotate: layer(progress, i, ['-180deg', '0deg', '180deg']) },
                { scale: layer(progress, i, [0.4, 1, 0.4]) },
              ],
            }
          : null,
      ),
    }),
    [press, sweep, width, busy, titles, icons, rolling, turning, progress],
  );

  const radius = height / 2;
  const iconSize = chip * 0.42;

  return (
    <Animated.View
      style={[
        styles.wrap,
        { height, borderRadius: radius },
        !disabled && { boxShadow: `0px 10px 26px ${glowColor}` },
        disabled && styles.disabled,
        motion.button,
        style,
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        disabled={inactive}
        onLayout={measure}
        accessibilityRole="button"
        accessibilityLabel={titles[index] ?? titles[0]}
        accessibilityState={{ disabled: inactive, busy: loading }}
        style={[styles.touch, { borderRadius: radius }]}
      >
        <LinearGradient colors={gradient} {...DIAGONAL} style={styles.fill} />
        <LinearGradient colors={GLOSS} style={styles.gloss} />
        {shine && (
          <Animated.View
            style={[
              styles.sheen,
              { top: -height / 2, height: height * 2 },
              motion.sheen,
            ]}
          >
            <LinearGradient colors={SHEEN} {...ROW} style={styles.fill} />
          </Animated.View>
        )}

        <Animated.View style={[styles.fill, styles.center, motion.content]}>
          <View style={[styles.labels, { marginHorizontal: chip + 12 }]}>
            {titles.map((text, i) => (
              <Animated.Text
                key={text}
                numberOfLines={1}
                style={[
                  styles.label,
                  { color: textColor },
                  i > 0 && styles.layer,
                  motion.labels[i],
                  textStyle,
                ]}
              >
                {text}
              </Animated.Text>
            ))}
          </View>
          <View
            style={[
              styles.chip,
              {
                width: chip,
                height: chip,
                borderRadius: chip / 2,
                backgroundColor: chipColor,
              },
            ]}
          >
            {icons.map((source, i) => (
              <Animated.Image
                key={i}
                source={source}
                style={[
                  { width: iconSize, height: iconSize, tintColor: iconColor },
                  i > 0 && styles.iconLayer,
                  motion.icons[i],
                ]}
              />
            ))}
          </View>
        </Animated.View>

        {loading && (
          <Animated.View style={[styles.fill, styles.center, motion.loader]}>
            <Loader color={textColor} size={24} />
          </Animated.View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

export default memo(GradientButton);

const createStyles = () =>
  StyleSheet.create({
    wrap: {
      alignSelf: 'stretch',
    },

    touch: {
      flex: 1,
      overflow: 'hidden',
    },

    fill: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    },

    center: {
      alignItems: 'center',
      justifyContent: 'center',
    },

    gloss: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: '55%',
    },

    sheen: {
      position: 'absolute',
      left: 0,
      width: SHEEN_WIDTH,
    },

    labels: {
      alignSelf: 'stretch',
      height: LINE,
      justifyContent: 'center',
      overflow: 'hidden',
    },

    label: {
      fontFamily: typography.semiBold,
      fontSize: 17,
      lineHeight: LINE,
      letterSpacing: 0.3,
      textAlign: 'center',
      includeFontPadding: false,
    },

    layer: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
    },

    chip: {
      position: 'absolute',
      top: 6,
      right: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },

    iconLayer: {
      position: 'absolute',
    },

    disabled: {
      opacity: 0.55,
    },
  });

const styles = createStyles();
