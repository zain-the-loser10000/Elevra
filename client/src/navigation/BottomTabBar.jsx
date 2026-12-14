/**
 * @file BottomTabBar.jsx
 * @module navigation/BottomTabBar
 * @description Floating tab bar with the Elevra logo raised in the middle as Home. A dark green
 * bubble springs to the active tab, stretching on the way, and can be dragged across the bar. One native-driven value drives every tab, so switching
 * re-renders only the tab that gains focus and the one that loses it. Each tab carries a badge,
 * in its screen's color, with what is pending there.
 */

import React, { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useAnimatedValue,
  useWindowDimensions,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../styles/Themes';
import { useTabBadges } from './tabBadges';
import { tourTarget } from '../screens/guide-screen/tourTargets';

const { colors, typography, tones } = theme;
const tone = tones.auth;
const MARGIN = 10;
const PADDING = 2;
const BUBBLE = [colors.primary, colors.ink];
const LOGO = require('../assets/logo/logo.png');
// The first five routes are on the bar, Home in the middle; later routes have no button.
const SLOTS = 5;
const CENTER = 2;
const BUTTON = 64;
const BADGE_COLORS = {
  Goals: colors.primaryLight,
  Habits: colors.teal,
  Tasks: colors.goldInk,
  Journal: colors.plum,
};

const TabItem = memo(props => {
  const { label, icon, activeColor, index, focused, position, onPress } = props;
  const { badge } = props;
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
      ref={tourTarget(label)}
      style={styles.item}
      activeOpacity={0.7}
      onPress={() => onPress(index)}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      accessibilityValue={badge ? { text: `${badge} pending` } : undefined}
    >
      <Animated.View style={[styles.iconBox, motion.icon]}>
        <Animated.Image
          source={icon}
          style={[styles.icon, styles.idleIcon, motion.idle]}
        />
        <Animated.Image
          source={icon}
          style={[styles.icon, { tintColor: activeColor }, motion.active]}
        />
        {badge > 0 && (
          <View
            style={[styles.badge, { backgroundColor: BADGE_COLORS[label] }]}
          >
            <Text style={styles.count}>{badge > 99 ? '99+' : badge}</Text>
          </View>
        )}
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

const HomeButton = memo(({ focused, position, onPress }) => {
  const motion = useMemo(
    () => ({
      transform: [
        {
          scale: position.interpolate({
            inputRange: [CENTER - 1, CENTER, CENTER + 1],
            outputRange: [1, 1.1, 1],
            extrapolate: 'clamp',
          }),
        },
      ],
    }),
    [position],
  );

  return (
    <Animated.View style={[styles.home, motion]}>
      <TouchableOpacity
        style={styles.homeButton}
        activeOpacity={0.85}
        onPress={() => onPress(CENTER)}
        accessibilityRole="tab"
        accessibilityLabel="Home"
        accessibilityState={{ selected: focused }}
      >
        <Image source={LOGO} style={styles.logo} />
      </TouchableOpacity>
    </Animated.View>
  );
});

const BottomTabBar = ({ state, descriptors, navigation, icons }) => {
  const insets = useSafeAreaInsets();
  const badges = useTabBadges();
  const { width } = useWindowDimensions();
  const slot = (width - (MARGIN + PADDING) * 2) / SLOTS;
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

  const at = x => Math.min(SLOTS - 1, Math.max(0, (x - PADDING) / slot - 0.5));
  const drag = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-10, 10],
    onUpdate: e => position.setValue(at(e.x)),
    onDeactivate: e => select(Math.round(at(e.x))),
  });

  const bubble = useMemo(() => {
    // Full size on a tab, stretched half way between two.
    const steps = Array.from({ length: SLOTS * 2 - 1 }, (_, i) => i / 2);
    return {
      width: slot,
      // Hidden under the Home button, where it would peek out below, and on a screen with
      // no button (Profile, past the last slot).
      opacity: position.interpolate({
        inputRange: [CENTER - 1, CENTER, CENTER + 1, SLOTS - 1, SLOTS],
        outputRange: [1, 0, 1, 1, 0],
        extrapolate: 'clamp',
      }),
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
  }, [position, slot]);

  const { sceneStyle } = descriptors[state.routes[state.index].key].options;

  return (
    <View
      style={[styles.wrap, sceneStyle, { paddingBottom: insets.bottom + 10 }]}
    >
      <GestureDetector gesture={drag}>
        <View style={styles.bar} accessibilityRole="tablist">
          <Animated.View style={[styles.bubble, bubble]}>
            <LinearGradient colors={BUBBLE} style={styles.pill} />
          </Animated.View>
          {state.routes
            .slice(0, SLOTS)
            .map((route, index) =>
              index === CENTER ? (
                <View key={route.key} style={styles.item} />
              ) : (
                <TabItem
                  key={route.key}
                  label={route.name}
                  badge={badges[route.name]}
                  icon={icons[route.name]}
                  activeColor={
                    descriptors[route.key].options.sceneStyle.backgroundColor
                  }
                  index={index}
                  focused={state.index === index}
                  position={position}
                  onPress={select}
                />
              ),
            )}
        </View>
      </GestureDetector>
      <HomeButton
        focused={state.index === CENTER}
        position={position}
        onPress={select}
      />
    </View>
  );
};

export default BottomTabBar;

const createStyles = () =>
  StyleSheet.create({
    wrap: {
      // Room for the half of the Home button that stands above the bar.
      paddingTop: BUTTON / 2 + 2,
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

    home: {
      position: 'absolute',
      top: 6,
      alignSelf: 'center',
    },

    homeButton: {
      width: BUTTON,
      height: BUTTON,
      borderRadius: BUTTON / 2,
      borderWidth: 4,
      borderColor: tone.field,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tone.field,
      boxShadow: '0px 4px 14px rgba(10, 38, 25, 0.22)',
    },

    // The artwork has a clear margin; drawing it larger lets it fill the circle.
    logo: {
      width: (BUTTON - 8) * 1.2,
      height: (BUTTON - 8) * 1.2,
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

    badge: {
      position: 'absolute',
      top: -1,
      right: 4,
      minWidth: 18,
      height: 18,
      paddingHorizontal: 4,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 9,
      borderWidth: 1.5,
      borderColor: tone.field,
    },

    count: {
      color: colors.white,
      fontFamily: typography.semiBold,
      fontSize: 9,
      includeFontPadding: false,
    },

    idleIcon: {
      tintColor: tone.muted,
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
