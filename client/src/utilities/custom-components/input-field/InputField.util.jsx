/**
 * @file InputField.util.jsx
 * @module utilities/custom-components/input-field/InputField
 * @description Night-glass text field. On focus a gold gradient ring lights up with a streak of
 * light running along it, the PNG icon bounces and turns gold and the label floats up. A valid
 * value pops a spinning gold star at the end, or with `validLeftIcon` turns the icon over (a lock
 * that opens); an error turns the ring coral, shakes the field and slides in a message with an
 * icon. `footer` sits at the right of the message line (a "Forgot password?" link, say). Colors,
 * icons and sizes are all props; `secureTextEntry` adds a show/hide toggle. Other props go to
 * the TextInput.
 */

import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
  useAnimatedValue,
  useWindowDimensions,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { theme } from '../../../styles/Themes';

const { colors, typography, tones } = theme;
const tone = tones.auth;

const EYE = require('../../../assets/icons/eye.png');
const EYE_OFF = require('../../../assets/icons/eye-off.png');
const SPARKLE = require('../../../assets/icons/sparkle.png');
const ERROR = require('../../../assets/icons/failure.png');
const HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 12 };
const DIAGONAL = { start: { x: 0, y: 0 }, end: { x: 1, y: 1 } };
const ROW = { start: { x: 0, y: 0.5 }, end: { x: 1, y: 0.5 } };
const STREAK = [
  'rgba(255, 255, 255, 0)',
  'rgba(255, 255, 255, 0.95)',
  'rgba(255, 255, 255, 0)',
];
const STREAK_WIDTH = 110;

const useToggle = (on, duration = 220) => {
  const value = useAnimatedValue(on ? 1 : 0);

  useEffect(() => {
    Animated.timing(value, {
      toValue: on ? 1 : 0,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [value, on, duration]);

  return value;
};

const useSpring = on => {
  const value = useAnimatedValue(on ? 1 : 0);

  useEffect(() => {
    Animated.spring(value, {
      toValue: on ? 1 : 0,
      friction: 5,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [value, on]);

  return value;
};

const InputField = ({
  ref,
  label,
  value = '',
  error = '',
  attempt = 0,
  valid = false,
  leftIcon,
  validLeftIcon,
  rightIcon,
  onRightIconPress,
  rightIconLabel,
  secureTextEntry = false,
  showIcon = EYE,
  hideIcon = EYE_OFF,
  validIcon = SPARKLE,
  errorIcon = ERROR,
  accentColor = tone.accent,
  ringColors = [colors.gold, colors.coralLight, colors.plum],
  glowColor = 'rgba(249, 192, 52, 0.24)',
  selectionColor = tone.accentSoft,
  errorColor = tone.error,
  borderColor = tone.fieldBorder,
  backgroundColor = tone.field,
  textColor = tone.ink,
  labelColor = tone.muted,
  iconColor = tone.muted,
  iconSize = 18,
  borderRadius = 50,
  height = 44,
  footer,
  style,
  inputStyle,
  onFocus,
  onBlur,
  ...inputProps
}) => {
  const { width } = useWindowDimensions();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const [message, setMessage] = useState(error);

  // Keeps the last error on screen while it fades out.
  if (error && error !== message) setMessage(error);

  const hasError = Boolean(error);
  const focus = useToggle(focused);
  const float = useToggle(focused || value !== '', 200);
  const alert = useToggle(hasError);
  const check = useSpring(valid && !hasError && !secureTextEntry && !rightIcon);
  const opened = useSpring(valid && !hasError && Boolean(validLeftIcon));
  const bump = useAnimatedValue(0);
  const streak = useAnimatedValue(1);
  const eye = useAnimatedValue(1);
  const shake = useAnimatedValue(0);

  useEffect(() => {
    if (!hasError) return;
    Animated.sequence(
      [10, -10, 7, -7, 3, 0].map(toValue =>
        Animated.timing(shake, {
          toValue,
          duration: 45,
          useNativeDriver: true,
        }),
      ),
    ).start();
  }, [shake, hasError, attempt]);

  const handleFocus = useCallback(
    event => {
      setFocused(true);
      bump.setValue(0);
      streak.setValue(0);
      Animated.parallel([
        Animated.sequence([
          Animated.timing(bump, {
            toValue: 1,
            duration: 110,
            useNativeDriver: true,
          }),
          Animated.spring(bump, {
            toValue: 0,
            friction: 4,
            tension: 140,
            useNativeDriver: true,
          }),
        ]),
        Animated.timing(streak, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
      onFocus?.(event);
    },
    [bump, streak, onFocus],
  );

  const handleBlur = useCallback(
    event => {
      setFocused(false);
      onBlur?.(event);
    },
    [onBlur],
  );

  const toggleHidden = useCallback(() => {
    setHidden(v => !v);
    eye.setValue(0);
    Animated.spring(eye, {
      toValue: 1,
      friction: 4,
      useNativeDriver: true,
    }).start();
  }, [eye]);

  const s = useMemo(
    () => createStyles({ height, borderRadius, iconSize }),
    [height, borderRadius, iconSize],
  );

  const motion = useMemo(
    () => ({
      glow: { opacity: focus },
      ring: { opacity: focus },
      streak: {
        transform: [
          {
            translateX: streak.interpolate({
              inputRange: [0, 1],
              outputRange: [-STREAK_WIDTH, width],
            }),
          },
        ],
      },
      alert: { opacity: alert },
      bump: {
        transform: [
          {
            scale: bump.interpolate({
              inputRange: [0, 1],
              outputRange: [1, 1.24],
            }),
          },
        ],
      },
      closed: {
        opacity: opened.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 0],
          extrapolate: 'clamp',
        }),
      },
      gold: { opacity: focus },
      opened: {
        opacity: opened.interpolate({
          inputRange: [0, 1],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        }),
        transform: [
          {
            rotate: opened.interpolate({
              inputRange: [0, 1],
              outputRange: ['-35deg', '0deg'],
            }),
          },
          {
            scale: opened.interpolate({
              inputRange: [0, 1],
              outputRange: [0.5, 1],
            }),
          },
        ],
      },
      label: {
        transform: [
          {
            translateY: float.interpolate({
              inputRange: [0, 1],
              outputRange: [0, -height * 0.2],
            }),
          },
          {
            scale: float.interpolate({
              inputRange: [0, 1],
              outputRange: [1, 0.74],
            }),
          },
        ],
      },
      labelColor: focus.interpolate({
        inputRange: [0, 1],
        outputRange: [labelColor, accentColor],
      }),
      halo: {
        opacity: check.interpolate({
          inputRange: [0, 1],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        }),
        transform: [
          {
            scale: check.interpolate({
              inputRange: [0, 1],
              outputRange: [0.3, 1],
            }),
          },
        ],
      },
      check: {
        opacity: check.interpolate({
          inputRange: [0, 0.3],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        }),
        transform: [
          { scale: check },
          {
            rotate: check.interpolate({
              inputRange: [0, 1],
              outputRange: ['-120deg', '0deg'],
            }),
          },
        ],
      },
      eye: {
        transform: [
          {
            scale: eye.interpolate({
              inputRange: [0, 1],
              outputRange: [0.5, 1],
            }),
          },
          {
            rotate: eye.interpolate({
              inputRange: [0, 1],
              outputRange: ['-45deg', '0deg'],
            }),
          },
        ],
      },
      message: {
        opacity: alert,
        transform: [
          {
            translateY: alert.interpolate({
              inputRange: [0, 1],
              outputRange: [-8, 0],
            }),
          },
        ],
      },
    }),
    [
      focus,
      streak,
      width,
      alert,
      bump,
      opened,
      float,
      height,
      labelColor,
      accentColor,
      check,
      eye,
    ],
  );

  let trailing = null;
  if (secureTextEntry) {
    trailing = (
      <TouchableOpacity
        hitSlop={HIT_SLOP}
        onPress={toggleHidden}
        accessibilityRole="button"
        accessibilityLabel={`${hidden ? 'Show' : 'Hide'} ${label}`}
      >
        <Animated.Image
          source={hidden ? showIcon : hideIcon}
          style={[s.icon, { tintColor: labelColor }, motion.eye]}
        />
      </TouchableOpacity>
    );
  } else if (rightIcon) {
    trailing = (
      <TouchableOpacity
        hitSlop={HIT_SLOP}
        onPress={onRightIconPress}
        accessibilityRole="button"
        accessibilityLabel={rightIconLabel}
      >
        <Image source={rightIcon} style={[s.icon, { tintColor: labelColor }]} />
      </TouchableOpacity>
    );
  } else if (validIcon) {
    trailing = (
      <View style={s.trail}>
        <Animated.View
          style={[s.halo, { backgroundColor: selectionColor }, motion.halo]}
        />
        <Animated.Image
          source={validIcon}
          style={[s.valid, { tintColor: accentColor }, motion.check]}
        />
      </View>
    );
  }

  return (
    <Animated.View style={[{ transform: [{ translateX: shake }] }, style]}>
      <View style={s.field}>
        <Animated.View
          style={[
            s.glow,
            { boxShadow: `0px 8px 26px ${glowColor}` },
            motion.glow,
          ]}
        />
        <View style={[s.ring, s.thin, { backgroundColor: borderColor }]} />
        <Animated.View style={[s.ring, s.thick, motion.ring]}>
          <LinearGradient colors={ringColors} {...DIAGONAL} style={s.cover} />
          <Animated.View style={[s.streak, motion.streak]}>
            <LinearGradient colors={STREAK} {...ROW} style={s.cover} />
          </Animated.View>
        </Animated.View>
        <Animated.View
          style={[
            s.ring,
            s.thick,
            { backgroundColor: errorColor },
            motion.alert,
          ]}
        />

        <View style={[s.box, { backgroundColor }]}>
          {!!leftIcon && (
            <View style={s.lead}>
              <Animated.View style={[s.iconBox, motion.bump]}>
                <Animated.View style={motion.closed}>
                  <Image
                    source={leftIcon}
                    style={[s.icon, { tintColor: iconColor }]}
                  />
                  <Animated.Image
                    source={leftIcon}
                    style={[
                      s.icon,
                      s.over,
                      { tintColor: accentColor },
                      motion.gold,
                    ]}
                  />
                </Animated.View>
                {!!validLeftIcon && (
                  <Animated.Image
                    source={validLeftIcon}
                    style={[
                      s.icon,
                      s.over,
                      { tintColor: accentColor },
                      motion.opened,
                    ]}
                  />
                )}
              </Animated.View>
              <View style={[s.divider, { backgroundColor: borderColor }]} />
            </View>
          )}

          <View style={s.body}>
            <Animated.Text
              numberOfLines={1}
              importantForAccessibility="no"
              accessibilityElementsHidden
              style={[
                s.label,
                motion.label,
                { color: hasError ? errorColor : motion.labelColor },
              ]}
            >
              {label}
            </Animated.Text>
            <TextInput
              ref={ref}
              value={value}
              accessibilityLabel={label}
              secureTextEntry={secureTextEntry && hidden}
              selectionColor={selectionColor}
              cursorColor={accentColor}
              keyboardAppearance="dark"
              underlineColorAndroid="transparent"
              onFocus={handleFocus}
              onBlur={handleBlur}
              style={[s.input, { color: textColor }, inputStyle]}
              {...inputProps}
            />
          </View>

          {trailing}
        </View>
      </View>

      <View style={s.messageRow}>
        <Animated.View style={[s.messageBody, motion.message]}>
          {!!message && <Image source={errorIcon} style={s.messageIcon} />}
          <Animated.Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[s.message, { color: errorColor }]}
          >
            {message}
          </Animated.Text>
        </Animated.View>
        {footer}
      </View>
    </Animated.View>
  );
};

export default memo(InputField);

const THIN = 1;
const THICK = 1.6;

const createStyles = ({ height, borderRadius, iconSize }) =>
  StyleSheet.create({
    field: {
      height,
    },

    glow: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      borderRadius,
    },

    ring: {
      position: 'absolute',
      overflow: 'hidden',
    },

    thin: {
      top: -THIN,
      right: -THIN,
      bottom: -THIN,
      left: -THIN,
      borderRadius: borderRadius + THIN,
    },

    thick: {
      top: -THICK,
      right: -THICK,
      bottom: -THICK,
      left: -THICK,
      borderRadius: borderRadius + THICK,
    },

    cover: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    },

    streak: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      width: STREAK_WIDTH,
    },

    box: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      paddingLeft: 18,
      paddingRight: 16,
      borderRadius,
    },

    lead: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    iconBox: {
      width: iconSize,
      height: iconSize,
    },

    icon: {
      width: iconSize,
      height: iconSize,
    },

    over: {
      position: 'absolute',
      top: 0,
      left: 0,
    },

    divider: {
      width: 1,
      height: height * 0.36,
      marginLeft: 14,
    },

    body: {
      flex: 1,
      alignSelf: 'stretch',
      justifyContent: 'center',
      marginLeft: 14,
      marginRight: 10,
    },

    label: {
      position: 'absolute',
      pointerEvents: 'none',
      left: 0,
      right: 0,
      transformOrigin: 'left',
      fontFamily: typography.medium,
      fontSize: typography.fontSize.xs,
    },

    input: {
      height: '100%',
      paddingTop: height * 0.3,
      paddingBottom: 0,
      paddingHorizontal: 0,
      includeFontPadding: false,
      fontFamily: typography.semiBold,
      fontSize: typography.fontSize.xs,
    },

    trail: {
      width: 26,
      height: 26,
      alignItems: 'center',
      justifyContent: 'center',
    },

    halo: {
      position: 'absolute',
      width: 26,
      height: 26,
      borderRadius: 13,
    },

    valid: {
      width: 13,
      height: 13,
    },

    messageRow: {
      minHeight: 22,
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 6,
      marginBottom: 12,
      paddingLeft: 6,
    },

    messageBody: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },

    messageIcon: {
      width: 14,
      height: 14,
    },

    message: {
      flex: 1,
      fontFamily: typography.medium,
      fontSize: typography.fontSize.caption,
    },
  });
