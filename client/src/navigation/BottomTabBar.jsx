/**
 * @file BottomTabBar.jsx
 * @module navigation/BottomTabBar
 * @description Floating tab bar. A gold bubble springs to the active tab, stretching on the way,
 * and can be dragged across the bar. One native-driven value drives every tab, so switching
 * re-renders only the tab that gains focus and the one that loses it.
 */

import React, { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  TouchableOpacity,
  View,
  useAnimatedValue,
  useWindowDimensions,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../styles/Themes';

const { colors, typography, tones } = theme;
const tone = tones.auth;
const MARGIN = 14;
const PADDING = 6;
const GOLD = [colors.star, colors.gold];

const TabItem = memo(({ label, icon, index, focused, position, onPress }) => {
  const motion = useMemo(() => {
    const range = [index - 1, index, index + 1];
    const to = (outputRange, extra) =>
      position.interpolate({
        inputRange: range,
        outputRange,
        extrapolate: 'clamp',
        ...extra,
      });
    return {
      icon: { transform: [{ scale: to([1, 1.12, 1]) }] },
      idle: { opacity: to([1, 0, 1]) },
      active: { opacity: to([0, 1, 0]) },
      idleLabel: { opacity: to([1, 0, 1]) },
      activeLabel: {
        opacity: to([0, 1, 0]),
        transform: [{ translateY: to([4, 0, 4]) }],
      },
    };
  }, [index, position]);

  return (
    <TouchableOpacity
      style={styles.item}
      activeOpacity={0.7}
      onPress={() => onPress(index)}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
    >
      <Animated.View style={[styles.iconBox, motion.icon]}>
        <Animated.Image
          source={icon}
          style={[styles.icon, styles.idleIcon, motion.idle]}
        />
        <Animated.Image
          source={icon}
          style={[styles.icon, styles.activeIcon, motion.active]}
        />
      </Animated.View>
      <View>
        <Animated.Text style={[styles.label, motion.idleLabel]}>
          {label}
        </Animated.Text>
        <Animated.Text
          style={[styles.label, styles.activeLabel, motion.activeLabel]}
        >
          {label}
        </Animated.Text>
      </View>
    </TouchableOpacity>
  );
});

const BottomTabBar = ({ state, descriptors, navigation, icons }) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const count = state.routes.length;
  const slot = (width - (MARGIN + PADDING) * 2) / count;
  const position = useAnimatedValue(state.index);
  const latest = useRef(state);
  latest.current = state;

  const settle = useCallback(
    toValue =>
      Animated.spring(position, {
        toValue,
        stiffness: 210,
        damping: 20,
        mass: 0.8,
        useNativeDriver: true,
      }).start(),
    [position],
  );

  useEffect(() => {
    settle(state.index);
  }, [settle, state.index]);

  const select = useCallback(
    index => {
      const { index: current, routes } = latest.current;
      const route = routes[index];
      const event = navigation.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });
      if (index !== current && !event.defaultPrevented) {
        navigation.navigate(route.name, route.params);
      } else {
        settle(current);
      }
    },
    [navigation, settle],
  );

  const at = x => Math.min(count - 1, Math.max(0, (x - PADDING) / slot - 0.5));
  const drag = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-10, 10],
    onUpdate: e => position.setValue(at(e.x)),
    onDeactivate: e => select(Math.round(at(e.x))),
  });

  const bubble = useMemo(() => {
    // Full size on a tab, stretched half way between two.
    const steps = Array.from({ length: count * 2 - 1 }, (_, i) => i / 2);
    return {
      width: slot,
      transform: [
        { translateX: Animated.multiply(position, slot) },
        {
          scaleX: position.interpolate({
            inputRange: steps,
            outputRange: steps.map((_, i) => (i % 2 ? 1.5 : 1)),
          }),
        },
      ],
    };
  }, [position, slot, count]);

  const { sceneStyle } = descriptors[state.routes[state.index].key].options;

  return (
    <View
      style={[styles.wrap, sceneStyle, { paddingBottom: insets.bottom + 10 }]}
    >
      <GestureDetector gesture={drag}>
        <View style={styles.bar} accessibilityRole="tablist">
          <Animated.View style={[styles.bubble, bubble]}>
            <LinearGradient colors={GOLD} style={styles.pill} />
          </Animated.View>
          {state.routes.map((route, index) => (
            <TabItem
              key={route.key}
              label={route.name}
              icon={icons[route.name]}
              index={index}
              focused={state.index === index}
              position={position}
              onPress={select}
            />
          ))}
        </View>
      </GestureDetector>
    </View>
  );
};

export default BottomTabBar;

const createStyles = () =>
  StyleSheet.create({
    wrap: {
      paddingTop: 8,
      paddingHorizontal: MARGIN,
    },

    bar: {
      flexDirection: 'row',
      padding: PADDING,
      borderRadius: 30,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tone.glassBorder,
      backgroundColor: tone.field,
      boxShadow: '0px 6px 20px rgba(10, 38, 25, 0.10)',
    },

    bubble: {
      position: 'absolute',
      top: PADDING,
      left: PADDING,
      height: 34,
      alignItems: 'center',
    },

    pill: {
      width: 48,
      height: 34,
      borderRadius: 17,
    },

    item: {
      flex: 1,
      alignItems: 'center',
      gap: 4,
    },

    iconBox: {
      width: 48,
      height: 34,
      alignItems: 'center',
      justifyContent: 'center',
    },

    icon: {
      position: 'absolute',
      width: 21,
      height: 21,
    },

    idleIcon: {
      tintColor: tone.muted,
    },

    activeIcon: {
      tintColor: colors.ink,
    },

    label: {
      color: tone.muted,
      fontFamily: typography.medium,
      fontSize: 11,
    },

    activeLabel: {
      position: 'absolute',
      color: tone.accent,
    },
  });

const styles = createStyles();
