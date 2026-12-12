/**
 * @file Toast.util.jsx
 * @module utilities/custom-components/toast/Toast
 * @description "Island" toast built only on React Native's Animated. Wrap the app in
 * <ToastProvider> (inside SafeAreaProvider), then call `useToast()` anywhere:
 *
 *   const toast = useToast();
 *   toast.success('Welcome back!');
 *   toast.error('Invalid email or password.');
 *
 * A dark orb drops from the top with the icon (a spinning gold star, or a shaking alert), then
 * stretches sideways into a pill and the message slides in, while a thin line counts down the
 * time left. A tap or an upward swipe dismisses it; it then shrinks back into the orb and rises
 * away. A new toast while one is open swaps the content in place.
 */

import React, {
  createContext,
  forwardRef,
  memo,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useAnimatedValue,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../../../styles/Themes';

const { colors, typography, tones } = theme;

const DURATION = 3200;
const HEIGHT = 64;
const MAX_WIDTH = 460;
const ISLAND = colors.white;
const RING = colors.border;

const TYPES = {
  success: {
    icon: require('../../../assets/icons/sparkle.png'),
    accent: colors.success,
    halo: 'rgba(249, 192, 52, 0.16)',
  },
  error: {
    icon: require('../../../assets/icons/alert.png'),
    accent: colors.error,
    halo: colors.errorTint,
  },
};

const ToastContext = createContext(null);

/**
 * The pill: two round caps and a middle that stretch apart, so it never squashes its ends. The
 * middle is drawn last and covers the inner halves of the caps, so their outlines join up.
 */
const Shape = memo(({ expand, span, shadow }) => {
  const motion = useMemo(
    () => ({
      left: {
        transform: [
          {
            translateX: expand.interpolate({
              inputRange: [0, 1],
              outputRange: [0, -span / 2],
            }),
          },
        ],
      },
      right: {
        transform: [
          {
            translateX: expand.interpolate({
              inputRange: [0, 1],
              outputRange: [0, span / 2],
            }),
          },
        ],
      },
      middle: {
        width: Math.max(1, span),
        transform: [
          {
            scaleX: expand.interpolate({
              inputRange: [0, 1],
              outputRange: [0.001, 1],
            }),
          },
        ],
      },
    }),
    [expand, span],
  );

  const cap = [
    styles.cap,
    { left: span / 2 },
    shadow ? styles.shadow : styles.capRing,
  ];
  const middle = [styles.middle, shadow ? styles.shadow : styles.middleRing];
  return (
    <View style={styles.shape}>
      <Animated.View style={[cap, motion.left]} />
      <Animated.View style={[cap, motion.right]} />
      <Animated.View style={[middle, motion.middle]} />
    </View>
  );
});

// Lives apart from the provider so a toast changing never re-renders the app beneath it.
const ToastHost = memo(
  forwardRef((_props, ref) => {
    const insets = useSafeAreaInsets();
    const { width: screen } = useWindowDimensions();
    const [toast, setToast] = useState(null);

    const drop = useAnimatedValue(0);
    const expand = useAnimatedValue(0);
    const swap = useAnimatedValue(0);
    const life = useAnimatedValue(0);
    const drag = useAnimatedValue(0);
    const running = useRef([]);
    const open = useRef(false);

    const width = Math.min(screen - 24, MAX_WIDTH);
    const span = width - HEIGHT;

    const stop = useCallback(() => {
      running.current.forEach(animation => animation.stop());
      running.current = [];
    }, []);

    const play = useCallback((...animations) => {
      running.current.push(...animations);
      animations.forEach(animation => animation.start());
    }, []);

    const hide = useCallback(() => {
      stop();
      open.current = false;
      const out = Animated.sequence([
        Animated.timing(expand, {
          toValue: 0,
          duration: 220,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(drop, {
          toValue: 0,
          duration: 220,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);
      running.current = [out];
      out.start(({ finished }) => finished && setToast(null));
    }, [stop, expand, drop]);

    const countdown = useCallback(() => {
      life.setValue(0);
      const timer = Animated.timing(life, {
        toValue: 1,
        duration: DURATION,
        delay: 300,
        easing: Easing.linear,
        useNativeDriver: true,
      });
      running.current.push(timer);
      timer.start(({ finished }) => finished && hide());
    }, [life, hide]);

    useImperativeHandle(
      ref,
      () => ({
        show: (type, message) => {
          stop();
          setToast({ type, message });
          drag.setValue(0);
          swap.setValue(0);

          if (open.current) {
            play(
              Animated.spring(swap, {
                toValue: 1,
                friction: 5,
                tension: 90,
                useNativeDriver: true,
              }),
              Animated.spring(expand, {
                toValue: 1,
                friction: 8,
                tension: 70,
                useNativeDriver: true,
              }),
            );
          } else {
            open.current = true;
            drop.setValue(0);
            expand.setValue(0);
            play(
              Animated.spring(drop, {
                toValue: 1,
                friction: 7,
                tension: 80,
                useNativeDriver: true,
              }),
              Animated.sequence([
                Animated.delay(140),
                Animated.parallel([
                  Animated.spring(swap, {
                    toValue: 1,
                    friction: 5,
                    tension: 90,
                    useNativeDriver: true,
                  }),
                  Animated.spring(expand, {
                    toValue: 1,
                    friction: 9,
                    tension: 60,
                    useNativeDriver: true,
                  }),
                ]),
              ]),
            );
          }
          countdown();
        },
      }),
      [stop, play, drag, swap, expand, drop, countdown],
    );

    useEffect(() => stop, [stop]);

    const pan = useMemo(
      () =>
        PanResponder.create({
          onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dy) > 6,
          onPanResponderMove: (_, g) => drag.setValue(Math.min(0, g.dy)),
          onPanResponderRelease: (_, g) => {
            if (g.dy < -24 || g.vy < -0.5) hide();
            else
              Animated.spring(drag, {
                toValue: 0,
                friction: 6,
                useNativeDriver: true,
              }).start();
          },
        }),
      [drag, hide],
    );

    const motion = useMemo(
      () => ({
        host: {
          opacity: drop.interpolate({
            inputRange: [0, 0.3],
            outputRange: [0, 1],
            extrapolate: 'clamp',
          }),
          transform: [
            {
              translateY: Animated.add(
                drop.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-(insets.top + HEIGHT + 16), 0],
                }),
                drag,
              ),
            },
            {
              scale: drop.interpolate({
                inputRange: [0, 1],
                outputRange: [0.5, 1],
              }),
            },
          ],
        },
        icon: {
          transform: [
            {
              translateX: expand.interpolate({
                inputRange: [0, 1],
                outputRange: [0, -span / 2],
              }),
            },
          ],
        },
        halo: {
          opacity: swap.interpolate({
            inputRange: [0, 0.5, 1],
            outputRange: [0, 1, 0],
            extrapolate: 'clamp',
          }),
          transform: [
            {
              scale: swap.interpolate({
                inputRange: [0, 1],
                outputRange: [0.6, 1.7],
              }),
            },
          ],
        },
        body: {
          opacity: expand.interpolate({
            inputRange: [0.75, 1],
            outputRange: [0, 1],
            extrapolate: 'clamp',
          }),
          transform: [
            {
              translateX: expand.interpolate({
                inputRange: [0.75, 1],
                outputRange: [-12, 0],
                extrapolate: 'clamp',
              }),
            },
          ],
        },
        line: {
          opacity: expand.interpolate({
            inputRange: [0.7, 1],
            outputRange: [0, 1],
            extrapolate: 'clamp',
          }),
          transform: [
            {
              scaleX: life.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 0.001],
              }),
            },
          ],
        },
      }),
      [drop, drag, insets.top, expand, span, swap, life],
    );

    if (!toast) return null;

    const { icon, accent, halo } = TYPES[toast.type];
    const isError = toast.type === 'error';
    const iconMotion = {
      transform: [
        { scale: swap },
        {
          // Error icons shake as they settle; success stars spin in.
          rotate: swap.interpolate({
            inputRange: isError ? [0, 0.5, 0.75, 1] : [0, 1],
            outputRange: isError
              ? ['0deg', '-18deg', '14deg', '0deg']
              : ['-180deg', '0deg'],
          }),
        },
      ],
    };

    return (
      <Animated.View
        {...pan.panHandlers}
        style={[
          styles.host,
          { top: insets.top + 6, left: (screen - width) / 2, width },
          motion.host,
        ]}
      >
        <Shape expand={expand} span={span} shadow />
        <Shape expand={expand} span={span} />

        <Animated.View
          style={[
            styles.line,
            { left: HEIGHT / 2 + 6, right: HEIGHT / 2 + 6 },
            { backgroundColor: accent },
            motion.line,
          ]}
        />

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={hide}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          accessibilityLabel={toast.message}
          style={styles.touch}
        >
          <Animated.View
            style={[styles.iconSlot, { left: span / 2 }, motion.icon]}
          >
            <Animated.View
              style={[styles.halo, { borderColor: accent }, motion.halo]}
            />
            <View style={[styles.iconDisc, { backgroundColor: halo }]}>
              <Animated.Image
                source={icon}
                style={[styles.icon, { tintColor: accent }, iconMotion]}
              />
            </View>
          </Animated.View>

          <Animated.View style={[styles.body, motion.body]}>
            <Text style={styles.message} numberOfLines={2}>
              {toast.message}
            </Text>
          </Animated.View>
        </TouchableOpacity>
      </Animated.View>
    );
  }),
);

export const ToastProvider = ({ children }) => {
  const host = useRef(null);

  const value = useMemo(
    () => ({
      success: message => host.current?.show('success', message),
      error: message => host.current?.show('error', message),
    }),
    [],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastHost ref={host} />
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);

const createStyles = () =>
  StyleSheet.create({
    host: {
      position: 'absolute',
      height: HEIGHT,
    },

    shape: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    },

    cap: {
      position: 'absolute',
      top: 0,
      width: HEIGHT,
      height: HEIGHT,
      borderRadius: HEIGHT / 2,
      backgroundColor: ISLAND,
    },

    middle: {
      position: 'absolute',
      top: 0,
      left: HEIGHT / 2,
      height: HEIGHT,
      backgroundColor: ISLAND,
    },

    shadow: {
      boxShadow: '0px 12px 30px rgba(0, 0, 0, 0.38)',
    },

    capRing: {
      borderWidth: 1,
      borderColor: RING,
    },

    middleRing: {
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: RING,
    },

    line: {
      position: 'absolute',
      bottom: 7,
      height: 2,
      borderRadius: 1,
    },

    touch: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
    },

    iconSlot: {
      position: 'absolute',
      top: 0,
      width: HEIGHT,
      height: HEIGHT,
      alignItems: 'center',
      justifyContent: 'center',
    },

    halo: {
      position: 'absolute',
      width: 40,
      height: 40,
      borderRadius: 20,
      borderWidth: 2,
    },

    iconDisc: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },

    icon: {
      width: 22,
      height: 22,
    },

    body: {
      flex: 1,
      marginLeft: HEIGHT - 4,
      marginRight: 20,
    },

    message: {
      color: colors.ink,
      fontFamily: typography.semiBold,
      fontSize: 14,
      lineHeight: 19,
    },
  });

const styles = createStyles();
