/**
 * @file Skeleton.util.jsx
 * @module utilities/custom-components/skeleton/Skeleton
 * @description Shimmering placeholder of a screen while its data loads. Describe the shape with
 * `layout`, a list of blocks:
 *   { width, height, radius }   a bar or card (width defaults to '100%')
 *   { circle: 48 }              a round avatar or icon
 *   { row: [...blocks] }        blocks side by side (give them a width, or `flex: 1`)
 *   { card: [...blocks] }       blocks inside a padded card
 * Any block, row or card also takes `count` to repeat it and `style` for margins and the like.
 * One native-driven animation moves every shine; it stays still with "reduce motion" on.
 */

import React, { memo, useEffect, useMemo } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  useAnimatedValue,
  useWindowDimensions,
  View,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { theme } from '../../../styles/Themes';
import { useReduceMotion } from '../../custom-hooks/custom-reduce-motion/useReduceMotion.hook';

const { colors } = theme;

const LINES = [
  { height: 18, width: '50%' },
  { card: [{ width: '60%' }, { height: 10 }], count: 3 },
];
const START = { x: 0, y: 0.5 };
const END = { x: 1, y: 0.5 };
const CLEAR = 'rgba(255, 255, 255, 0)';

const Skeleton = ({
  layout = LINES,
  color = 'rgba(183, 155, 218, 0.24)',
  highlight = 'rgba(255, 255, 255, 0.85)',
  cardColor = colors.white,
  radius = 8,
  gap = 12,
  duration = 1200,
  style,
}) => {
  const { width: screen } = useWindowDimensions();
  const still = useReduceMotion();
  const sweep = useAnimatedValue(0);

  useEffect(() => {
    if (still) return undefined;
    const loop = Animated.loop(
      Animated.timing(sweep, {
        toValue: 1,
        duration,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [still, duration, sweep]);

  const shine = useMemo(
    () => ({
      transform: [
        {
          translateX: sweep.interpolate({
            inputRange: [0, 1],
            outputRange: [-screen, screen],
          }),
        },
      ],
    }),
    [sweep, screen],
  );

  const block = (item, key) => (
    <View
      key={key}
      style={[
        styles.block,
        {
          width: item.circle ?? item.width ?? (item.flex ? undefined : '100%'),
          height: item.circle ?? item.height ?? 14,
          borderRadius: item.circle ? item.circle / 2 : item.radius ?? radius,
          flex: item.flex,
          backgroundColor: color,
        },
        item.style,
      ]}
    >
      {!still && (
        <Animated.View style={[StyleSheet.absoluteFill, shine]}>
          <LinearGradient
            colors={[CLEAR, highlight, CLEAR]}
            start={START}
            end={END}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );

  const render = (items, parent = '') =>
    items.flatMap((item, index) =>
      Array.from({ length: item.count ?? 1 }, (_, copy) => {
        const key = `${parent}${index}-${copy}`;
        const children = item.row ?? item.card;
        if (!children) return block(item, key);
        return (
          <View
            key={key}
            style={[
              item.row
                ? styles.row
                : [styles.card, { backgroundColor: cardColor }],
              { gap, flex: item.flex },
              item.style,
            ]}
          >
            {render(children, `${key}.`)}
          </View>
        );
      }),
    );

  return (
    <View
      style={[{ gap }, style]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
    >
      {render(layout)}
    </View>
  );
};

export default memo(Skeleton);

const createStyles = () =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    card: {
      padding: 18,
      borderRadius: 20,
    },

    block: {
      overflow: 'hidden',
    },
  });

const styles = createStyles();
