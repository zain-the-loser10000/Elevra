/**
 * @file Splash.jsx
 * @module screens/splash-screen/Splash
 * @description "Four points, one star": goals, habits, journals and to-dos arrive as the four
 * points of a star, snap together into the Elevra mark, and the star rises above the wordmark.
 */

import React, { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { theme } from '../../styles/Themes';
import { useStore } from 'react-redux';
import { RECOVERY_RESET } from '../../navigation/recovery';
import { useSession } from '../../utilities/custom-hooks/custom-session/useSession.hook';
import { useResponsive } from '../../utilities/custom-hooks/custom-responsive/useResponsive.hook';

const { colors, typography } = theme;
const GRADIENT = [colors.lavender, colors.sage, colors.cream];

const GLOW = require('../../assets/splash/glow.png');

// Each image is the whole star canvas with one point painted, so they overlap exactly.
const POINTS = [
  {
    label: 'Goals',
    labelStyle: 'labelTop',
    source: require('../../assets/splash/point-top.png'),
    dir: [0, -1],
  },
  {
    label: 'Habits',
    labelStyle: 'labelRight',
    source: require('../../assets/splash/point-right.png'),
    dir: [1, 0],
  },
  {
    label: 'Journals',
    labelStyle: 'labelBottom',
    source: require('../../assets/splash/point-bottom.png'),
    dir: [0, 1],
  },
  {
    label: 'To-dos',
    labelStyle: 'labelLeft',
    source: require('../../assets/splash/point-left.png'),
    dir: [-1, 0],
  },
];

// The logo's three small stars, in the order they pop in.
const DOTS = ['dotTopLeft', 'dotTopRight', 'dotBottomRight'];

const TAGLINE = 'Rise a little, every day.';

// How long the finished star floats before the next screen takes over.
const HOLD = 1000;

const timing = (
  value,
  toValue,
  duration,
  { delay = 0, easing = Easing.out(Easing.cubic) } = {},
) =>
  Animated.timing(value, {
    toValue,
    duration,
    delay,
    easing,
    useNativeDriver: true,
  });

const range = (value, inputRange, outputRange) =>
  value.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });

// Everything on screen is sized from these, so it fits any phone or tablet.
const getMetrics = ({ width, height }) => {
  const unit = Math.min(width, height);
  const starHeight = unit * 0.58;

  return {
    unit,
    starHeight,
    starWidth: (starHeight * 2) / 3,
    gap: starHeight * 0.13, // how far apart the four points wait
    far: unit * 0.42, // how far out they come from
    rise: height * 0.09, // how far the finished star floats up
    centreX: width / 2,
    centreY: height * 0.5,
  };
};

const Splash = ({ navigation }) => {
  const metrics = getMetrics(useResponsive());
  const styles = createStyles(metrics);
  const { gap, far, rise } = metrics;

  const checkSession = useSession();
  const store = useStore();

  const anim = useRef({
    halo: new Animated.Value(0),
    arrive: POINTS.map(() => new Animated.Value(0)),
    join: new Animated.Value(0), // 0 = four pieces apart, 1 = one star
    impact: new Animated.Value(0),
    dots: DOTS.map(() => new Animated.Value(0)),
    lift: new Animated.Value(0),
    tagline: new Animated.Value(0),
    breathe: new Animated.Value(0),
  }).current;

  useEffect(() => {
    let running;
    let breathing;
    let leaving;
    let cancelled = false;
    const { halo, arrive, join, impact, dots, lift, tagline, breathe } = anim;

    // Checked while the intro plays, so it rarely adds any waiting.
    const session = checkSession();

    const leave = () => {
      leaving = setTimeout(async () => {
        const signedIn = await session;
        if (cancelled) return;
        const { onboardingSeen, deletedAccount } = store.getState().app;
        // Until it is recovered or gone for good, a deleted account opens on recovery.
        if (
          !signedIn &&
          deletedAccount &&
          (deletedAccount.recoverAt ||
            new Date(deletedAccount.recoverUntil) > Date.now())
        ) {
          navigation.reset(RECOVERY_RESET);
          return;
        }
        navigation.replace(
          signedIn ? 'Main' : onboardingSeen ? 'Auth' : 'Onboarding',
        );
      }, HOLD);
    };

    const play = () => {
      running = Animated.sequence([
        Animated.parallel([
          timing(halo, 1, 1400),
          Animated.stagger(
            190,
            arrive.map(value => timing(value, 1, 520, { delay: 150 })),
          ),
        ]),
        // Pulls apart a touch before snapping shut.
        timing(join, 1, 460, {
          delay: 240,
          easing: Easing.in(Easing.back(2.4)),
        }),
        Animated.parallel([
          timing(impact, 1, 800, { easing: Easing.linear }),
          Animated.stagger(
            90,
            dots.map(value =>
              timing(value, 1, 380, { easing: Easing.out(Easing.back(3)) }),
            ),
          ),
          timing(lift, 1, 760, {
            delay: 320,
            easing: Easing.inOut(Easing.cubic),
          }),
          timing(tagline, 1, 500, { delay: 900 }),
        ]),
      ]);
      running.start(({ finished }) => {
        if (!finished) return;
        breathing = Animated.loop(
          Animated.sequence([
            timing(breathe, 1, 1900, { easing: Easing.inOut(Easing.sin) }),
            timing(breathe, 0, 1900, { easing: Easing.inOut(Easing.sin) }),
          ]),
        );
        breathing.start();
        leave();
      });
    };

    // With "reduce motion" on, show the finished picture straight away.
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then(reduce => {
        if (cancelled) return;
        if (!reduce) return play();
        [halo, ...arrive, join, impact, ...dots, lift, tagline].forEach(value =>
          value.setValue(1),
        );
        leave();
      });

    return () => {
      cancelled = true;
      running?.stop();
      breathing?.stop();
      clearTimeout(leaving);
    };
  }, [anim, navigation, checkSession, store]);

  return (
    <View
      style={styles.screen}
      accessible
      accessibilityLabel={`Elevra. ${TAGLINE}`}
    >
      <StatusBar barStyle="dark-content" />
      <LinearGradient colors={GRADIENT} style={StyleSheet.absoluteFill} />

      {/* Everything the star is made of moves up together */}
      <Animated.View
        style={[
          styles.anchor,
          {
            transform: [
              {
                translateY: Animated.add(
                  range(anim.lift, [0, 1], [0, -rise]),
                  range(anim.breathe, [0, 1], [0, -8]),
                ),
              },
            ],
          },
        ]}
      >
        <Animated.Image
          source={GLOW}
          style={[
            styles.halo,
            {
              opacity: anim.halo,
              transform: [{ scale: range(anim.breathe, [0, 1], [1, 1.08]) }],
            },
          ]}
        />

        {/* Flash and ring at the moment the points meet */}
        <Animated.Image
          source={GLOW}
          style={[
            styles.flash,
            { opacity: range(anim.impact, [0, 0.12, 1], [0, 0.85, 0]) },
          ]}
        />
        <Animated.View
          style={[
            styles.ring,
            {
              opacity: range(anim.impact, [0, 0.05, 1], [0, 0.8, 0]),
              transform: [
                { scale: range(anim.impact, [0, 0.5, 1], [0.3, 1.35, 1.65]) },
              ],
            },
          ]}
        />

        <Animated.View
          style={[
            styles.star,
            {
              transform: [
                {
                  scale: range(
                    anim.impact,
                    [0, 0.14, 0.34, 0.55],
                    [1, 1.17, 0.95, 1],
                  ),
                },
              ],
            },
          ]}
        >
          {POINTS.map(({ label, source, dir }, i) => {
            // Distance from the finished position: in from `far`, rest at `gap`, then 0.
            const offset = axis =>
              Animated.add(
                range(
                  anim.arrive[i],
                  [0, 1],
                  [dir[axis] * far, dir[axis] * gap],
                ),
                anim.join.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -dir[axis] * gap],
                }),
              );

            return (
              <Animated.Image
                key={label}
                source={source}
                fadeDuration={0}
                style={[
                  styles.point,
                  {
                    opacity: anim.arrive[i],
                    transform: [
                      { translateX: offset(0) },
                      { translateY: offset(1) },
                    ],
                  },
                ]}
              />
            );
          })}
        </Animated.View>

        {POINTS.map(({ label, labelStyle }, i) => (
          <Animated.Text
            key={label}
            allowFontScaling={false}
            style={[
              styles[labelStyle],
              {
                opacity: Animated.multiply(
                  range(anim.arrive[i], [0.9, 1], [0, 1]),
                  range(anim.join, [0, 0.5], [1, 0]),
                ),
              },
            ]}
          >
            {label}
          </Animated.Text>
        ))}

        {DOTS.map((dot, i) => (
          <Animated.View
            key={dot}
            style={[styles[dot], { transform: [{ scale: anim.dots[i] }] }]}
          />
        ))}
      </Animated.View>

      <View style={styles.words}>
        <Animated.Text
          allowFontScaling={false}
          style={[
            styles.wordmark,
            {
              opacity: range(anim.lift, [0.35, 1], [0, 1]),
              transform: [{ translateY: range(anim.lift, [0.35, 1], [34, 0]) }],
            },
          ]}
        >
          Elevra
        </Animated.Text>
        <Animated.Text
          style={[
            styles.tagline,
            {
              opacity: range(anim.tagline, [0, 1], [0, 0.85]),
              transform: [{ translateY: range(anim.tagline, [0, 1], [10, 0]) }],
            },
          ]}
        >
          {TAGLINE}
        </Animated.Text>
      </View>
    </View>
  );
};

export default Splash;

const createStyles = ({
  unit,
  starHeight,
  starWidth,
  gap,
  rise,
  centreX,
  centreY,
}) => {
  // A square whose middle sits on the star's centre.
  const centred = size => ({
    position: 'absolute',
    top: -size / 2.5,
    left: -size / 2,
    width: size,
    height: size,
  });

  // One of the logo's small stars; x, y and size are in star heights.
  const dot = (x, y, size) => ({
    position: 'absolute',
    top: (y - size / 2) * starHeight,
    left: (x - size / 2) * starHeight,
    width: size * starHeight,
    height: size * starHeight,
    borderRadius: (size * starHeight) / 2,
    backgroundColor: colors.star,
  });

  // The name beside each point.
  const label = {
    position: 'absolute',
    color: colors.ink,
    fontFamily: typography.semiBold,
    fontSize: typography.fontSize.label,
    letterSpacing: 0.8,
  };

  return StyleSheet.create({
    /* Screen */

    screen: {
      flex: 1,
      overflow: 'hidden',
      // Same colour as the native launch window (values/colors.xml), so there is no flash.
      backgroundColor: colors.sage,
    },

    // A zero-size point that the whole star is positioned around.
    anchor: {
      position: 'absolute',
      top: centreY,
      left: centreX,
      width: 0,
      height: 0,
    },

    /* Glow and burst */

    halo: {
      ...centred(starHeight * 2.7),
      tintColor: colors.cream,
    },

    flash: {
      ...centred(starHeight * 1.5),
      tintColor: colors.cream,
    },

    ring: {
      ...centred(starHeight),
      borderRadius: starHeight / 2,
      borderWidth: 1.5,
      borderColor: colors.white,
    },

    /* Star */

    star: {
      position: 'absolute',
    },

    point: {
      position: 'absolute',
      top: -starHeight * 0.47,
      left: -starWidth / 2,
      width: starWidth,
      height: starHeight,
    },

    dotTopLeft: dot(-0.41, -0.32, 0.045),

    dotTopRight: dot(0.43, -0.35, 0.072),

    dotBottomRight: dot(0.41, 0.42, 0.045),

    /* Point labels */

    labelTop: {
      ...label,
      top: -starHeight * 0.47 - gap - 28,
      left: -60,
      width: 120,
      textAlign: 'center',
    },

    labelRight: {
      ...label,
      top: -10,
      left: starWidth / 2 + gap + 10,
      width: 100,
    },

    labelBottom: {
      ...label,
      top: starHeight * 0.53 + gap + 10,
      left: -60,
      width: 120,
      textAlign: 'center',
    },

    labelLeft: {
      ...label,
      top: -10,
      left: -starWidth / 2 - gap - 110,
      width: 100,
      textAlign: 'right',
    },

    /* Wordmark */

    words: {
      position: 'absolute',
      top: centreY - rise + starHeight * 0.72,
      left: 0,
      right: 0,
      alignItems: 'center',
    },

    wordmark: {
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: unit * 0.14,
      letterSpacing: 1,
    },

    tagline: {
      color: colors.ink,
      fontFamily: typography.medium,
      fontSize: unit * 0.042,
      letterSpacing: 0.4,
    },
  });
};
