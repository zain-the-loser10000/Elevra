/**
 * @file OtpField.util.jsx
 * @module utilities/custom-components/otp-field/OtpField
 * @description Code tiles styled like a split-flap board: each character flips down into its tile
 * with a flash of gold, a gold rail under the tiles fills as the code grows and the active tile
 * glows with a blinking caret. `status` says what the code is doing: 'verifying' gathers the
 * tiles into a spinning ring while the server checks, 'success' pulls them into one gold star,
 * and 'idle' sends them back to the row (where an error shakes them). One invisible TextInput
 * lies over the tiles, so typing, pasting and autofill work natively.
 */

import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
  useAnimatedValue,
} from 'react-native';
import { theme } from '../../../styles/Themes';

const { typography, tones } = theme;
const tone = tones.auth;

const SPARKLE = require('../../../assets/icons/sparkle.png');
// Turns off Android's suggestions and autocorrect, which would mangle a case-sensitive code.
const KEYBOARD = Platform.OS === 'android' ? 'visible-password' : 'default';
const GAP = 8;
const STAR = 46;

const Tile = memo(
  ({
    char,
    active,
    error,
    width,
    height,
    slot,
    accentColor,
    errorColor,
    tileColor,
    borderColor,
    filledColor,
    textColor,
  }) => {
    const [last, setLast] = useState(char);
    const flip = useAnimatedValue(char ? 1 : 0);
    const flash = useAnimatedValue(0);
    const caret = useAnimatedValue(0);

    // The last character stays rendered while it flips away.
    if (char && char !== last) setLast(char);

    useEffect(() => {
      if (!char) {
        Animated.timing(flip, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }).start();
        return;
      }
      flip.setValue(0);
      flash.setValue(1);
      Animated.parallel([
        Animated.spring(flip, {
          toValue: 1,
          friction: 6,
          tension: 110,
          useNativeDriver: true,
        }),
        Animated.timing(flash, {
          toValue: 0,
          duration: 520,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start();
    }, [char, flip, flash]);

    const blinking = active && !char;
    useEffect(() => {
      if (!blinking) return undefined;
      const blink = Animated.loop(
        Animated.sequence(
          [1, 0].map(toValue =>
            Animated.timing(caret, {
              toValue,
              duration: 450,
              useNativeDriver: true,
            }),
          ),
        ),
      );
      blink.start();
      return () => blink.stop();
    }, [caret, blinking]);

    const motion = useMemo(
      () => ({
        flash: {
          opacity: flash.interpolate({
            inputRange: [0, 1],
            outputRange: [0, 0.3],
          }),
        },
        char: {
          opacity: flip.interpolate({
            inputRange: [0, 0.35, 1],
            outputRange: [0, 1, 1],
            extrapolate: 'clamp',
          }),
          transform: [
            { perspective: 300 },
            {
              rotateX: flip.interpolate({
                inputRange: [0, 1],
                outputRange: ['-100deg', '0deg'],
              }),
            },
            {
              translateY: flip.interpolate({
                inputRange: [0, 1],
                outputRange: [-8, 0],
              }),
            },
          ],
        },
        // Blinks by fading into the tile color: an opacity that keeps reaching 0 makes
        // Android send an accessibility event every blink.
        caret: {
          backgroundColor: caret.interpolate({
            inputRange: [0, 1],
            outputRange: [tileColor, accentColor],
          }),
        },
      }),
      [flash, flip, caret, tileColor, accentColor],
    );

    let ring = borderColor;
    if (error) ring = errorColor;
    else if (active) ring = accentColor;
    else if (char) ring = filledColor;

    return (
      <Animated.View style={[{ width, height }, slot]}>
        <View
          style={[
            styles.tile,
            { backgroundColor: tileColor, borderColor: ring },
            active && styles.active,
          ]}
        >
          <View style={styles.upper} />
          <Animated.View
            style={[
              styles.cover,
              { backgroundColor: accentColor },
              motion.flash,
            ]}
          />
          <Animated.Text
            style={[styles.char, { color: textColor }, motion.char]}
          >
            {last}
          </Animated.Text>
          <View style={styles.split} />
          {blinking && <Animated.View style={[styles.caret, motion.caret]} />}
        </View>
      </Animated.View>
    );
  },
);

const OtpField = ({
  value,
  onChangeText,
  error = '',
  attempt = 0,
  length = 6,
  status = 'idle',
  accentColor = tone.accent,
  errorColor = tone.error,
  tileColor = tone.field,
  borderColor = tone.fieldBorder,
  filledColor = tone.accentSoft,
  textColor = tone.ink,
  railColor = 'rgba(255, 255, 255, 0.08)',
  height = 64,
  ...inputProps
}) => {
  const [focused, setFocused] = useState(false);
  const [width, setWidth] = useState(0);
  const shake = useAnimatedValue(0);
  const fill = useAnimatedValue(0);
  const orbit = useAnimatedValue(0);
  const spin = useAnimatedValue(0);
  const gather = useAnimatedValue(0);
  const done = useAnimatedValue(0);
  const hasError = Boolean(error);
  const tileWidth = width ? (width - GAP * (length - 1)) / length : 0;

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

  useEffect(() => {
    Animated.spring(fill, {
      toValue: value.length / length,
      friction: 8,
      tension: 70,
      useNativeDriver: true,
    }).start();
  }, [fill, value.length, length]);

  useEffect(() => {
    if (status === 'verifying') {
      spin.setValue(0);
      const loop = Animated.loop(
        Animated.timing(spin, {
          toValue: 1,
          duration: 1200,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      );
      loop.start();
      Animated.spring(orbit, {
        toValue: 1,
        friction: 7,
        tension: 50,
        useNativeDriver: true,
      }).start();
      return () => loop.stop();
    }
    if (status === 'success') {
      Animated.sequence([
        Animated.timing(gather, {
          toValue: 1,
          duration: 260,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.spring(done, {
          toValue: 1,
          friction: 5,
          tension: 70,
          useNativeDriver: true,
        }),
      ]).start();
      return undefined;
    }
    gather.setValue(0);
    done.setValue(0);
    Animated.spring(orbit, {
      toValue: 0,
      friction: 7,
      tension: 60,
      useNativeDriver: true,
    }).start();
    return undefined;
  }, [status, spin, orbit, gather, done]);

  const handleChange = useCallback(
    text => onChangeText(text.replace(/[^0-9a-z]/gi, '').slice(0, length)),
    [onChangeText, length],
  );

  const measure = useCallback(
    event => setWidth(event.nativeEvent.layout.width),
    [],
  );

  const motion = useMemo(() => {
    const radius = Math.min(54, width * 0.16);
    const towards = (outputRange, input) =>
      input.interpolate({ inputRange: [0, 1], outputRange });

    return {
      slots: Array.from({ length }, (_, i) => {
        const dx = (i - (length - 1) / 2) * (tileWidth + GAP);
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / length;
        const ox = Math.cos(angle) * radius - dx;
        const oy = Math.sin(angle) * radius;
        return {
          transform: [
            {
              translateX: Animated.add(
                towards([0, ox], orbit),
                towards([0, -dx - ox], gather),
              ),
            },
            {
              translateY: Animated.add(
                towards([0, oy], orbit),
                towards([0, -oy], gather),
              ),
            },
            {
              scale: Animated.multiply(
                towards([1, 0.4], orbit),
                towards([1, 0], gather),
              ),
            },
          ],
        };
      }),
      row: {
        transform: [
          {
            rotate: Animated.multiply(spin, orbit).interpolate({
              inputRange: [0, 1],
              outputRange: ['0deg', '360deg'],
            }),
          },
        ],
      },
      rail: {
        opacity: orbit.interpolate({
          inputRange: [0, 0.4],
          outputRange: [1, 0],
          extrapolate: 'clamp',
        }),
      },
      fill: { transform: [{ scaleX: fill }] },
      head: {
        opacity: fill.interpolate({
          inputRange: [0, 0.05],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        }),
        transform: [
          { translateX: towards([-7, width - 7], fill) },
          { rotate: towards(['0deg', '180deg'], fill) },
        ],
      },
      star: {
        opacity: done.interpolate({
          inputRange: [0, 0.2],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        }),
        transform: [
          { scale: done },
          { rotate: towards(['-90deg', '0deg'], done) },
        ],
      },
      wave: {
        opacity: done.interpolate({
          inputRange: [0, 0.1, 1],
          outputRange: [0, 0.9, 0],
          extrapolate: 'clamp',
        }),
        transform: [{ scale: towards([0.4, 2.4], done) }],
      },
    };
  }, [length, tileWidth, width, orbit, gather, spin, fill, done]);

  const railTint = hasError ? errorColor : accentColor;
  const editable = status === 'idle';

  return (
    <View>
      <Animated.View
        onLayout={measure}
        style={[{ height }, { transform: [{ translateX: shake }] }]}
      >
        {width > 0 && (
          <Animated.View style={[styles.row, motion.row]}>
            {Array.from({ length }, (_, index) => (
              <Tile
                key={index}
                char={value[index] ?? ''}
                active={
                  editable &&
                  focused &&
                  index === Math.min(value.length, length - 1)
                }
                error={hasError}
                width={tileWidth}
                height={height}
                slot={motion.slots[index]}
                accentColor={accentColor}
                errorColor={errorColor}
                tileColor={tileColor}
                borderColor={borderColor}
                filledColor={filledColor}
                textColor={textColor}
              />
            ))}
          </Animated.View>
        )}
        <Animated.View
          style={[
            styles.wave,
            {
              borderColor: accentColor,
              left: width / 2 - 30,
              top: height / 2 - 30,
            },
            motion.wave,
          ]}
        />
        <Animated.Image
          source={SPARKLE}
          style={[
            styles.star,
            {
              tintColor: accentColor,
              left: width / 2 - STAR / 2,
              top: height / 2 - STAR / 2,
            },
            motion.star,
          ]}
        />
        <TextInput
          value={value}
          onChangeText={handleChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          editable={editable}
          accessibilityLabel="Verification code"
          keyboardType={KEYBOARD}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          keyboardAppearance="dark"
          caretHidden
          selectionColor="transparent"
          underlineColorAndroid="transparent"
          style={styles.input}
          {...inputProps}
        />
      </Animated.View>

      <Animated.View style={[styles.railBox, motion.rail]}>
        <View style={[styles.rail, { backgroundColor: railColor }]}>
          <Animated.View
            style={[
              styles.railFill,
              { backgroundColor: railTint },
              motion.fill,
            ]}
          />
        </View>
        <Animated.Image
          source={SPARKLE}
          style={[styles.head, { tintColor: railTint }, motion.head]}
        />
      </Animated.View>

      <Text style={[styles.message, { color: errorColor }]}>{error}</Text>
    </View>
  );
};

export default memo(OtpField);

const createStyles = () =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      gap: GAP,
    },

    tile: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      borderWidth: 1.5,
      borderRadius: 16,
    },

    active: {
      borderWidth: 2,
      boxShadow: '0px 0px 18px rgba(249, 192, 52, 0.35)',
    },

    upper: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: '50%',
      backgroundColor: 'rgba(255, 255, 255, 0.035)',
    },

    cover: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    },

    char: {
      fontFamily: typography.bold,
      fontSize: typography.fontSize.lg,
      includeFontPadding: false,
    },

    split: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: '50%',
      height: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.32)',
      borderBottomWidth: 1,
      borderBottomColor: 'rgba(255, 255, 255, 0.05)',
    },

    caret: {
      position: 'absolute',
      width: 2,
      height: 26,
      borderRadius: 1,
    },

    wave: {
      position: 'absolute',
      width: 60,
      height: 60,
      borderRadius: 30,
      borderWidth: 2,
    },

    star: {
      position: 'absolute',
      width: STAR,
      height: STAR,
    },

    // Tiny, see-through text: a tap anywhere then lands after the last character.
    input: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      padding: 0,
      fontSize: 1,
      color: 'transparent',
    },

    railBox: {
      height: 14,
      marginTop: 14,
      justifyContent: 'center',
    },

    rail: {
      height: 3,
      borderRadius: 2,
      overflow: 'hidden',
    },

    railFill: {
      flex: 1,
      transformOrigin: 'left',
    },

    head: {
      position: 'absolute',
      left: 0,
      width: 14,
      height: 14,
    },

    message: {
      minHeight: 22,
      paddingTop: 4,
      paddingHorizontal: 4,
      fontFamily: typography.medium,
      fontSize: typography.fontSize.caption,
    },
  });

const styles = createStyles();
