/**
 * @file AuthLayout.jsx
 * @module screens/auth-screen/AuthLayout
 * @description Frame of the auth screens: the night-sky hero (Sky) with the emblem drawn by
 * `renderEmblem({ height, top, enter })`, then the heading and the screen's content on the forest
 * floor, rising in one after another. `title` and `subtitle` may be arrays: with an Animated
 * `progress` (and `index` for screen readers) the title rolls like a slot machine, the subtitle
 * cross-fades and the sky pans and warms toward dawn. The last word of a title is gold.
 * Also exports the text link used on these screens.
 */

import React, {
  Children,
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Easing,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  TextInput,
  Text,
  TouchableOpacity,
  View,
  useAnimatedValue,
  useWindowDimensions,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../../styles/Themes';
import Sky from './Sky';

const { typography, tones } = theme;
const tone = tones.auth;

const BACK = require('../../assets/icons/back.png');
const HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };
const FADE = [`${tone.ground}00`, tone.ground];
// Room the footer button takes above the keyboard, plus a gap under the focused field.
const CLEARANCE = 96;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Maps the [from, to] slice of a 0..1 animation onto `outputRange`. */
const phase = (value, from, to, outputRange) =>
  value.interpolate({
    inputRange: [from, Math.min(1, to)],
    outputRange,
    extrapolate: 'clamp',
  });

export const AuthLink = memo(
  ({ prompt, title, icon, iconStyle, onPress, style }) => (
    <View style={[styles.link, style]}>
      {!!prompt && <Text style={styles.prompt}>{prompt}</Text>}
      <TouchableOpacity
        onPress={onPress}
        hitSlop={HIT_SLOP}
        style={styles.linkButton}
        accessibilityRole="button"
        accessibilityLabel={title}
      >
        {!!icon && (
          <Animated.Image source={icon} style={[styles.linkIcon, iconStyle]} />
        )}
        <Text style={styles.linkText}>{title}</Text>
      </TouchableOpacity>
    </View>
  ),
);

const Title = ({ text, style }) => {
  const at = text.lastIndexOf(' ');
  return (
    <Text style={style} accessibilityRole="header">
      {at > 0 && text.slice(0, at + 1)}
      <Text style={styles.gold}>{text.slice(at + 1)}</Text>
    </Text>
  );
};

const Heading = memo(
  ({ titles, subtitles, progress, index, enter, compact }) => {
    const line = compact ? 36 : 42;
    const many = titles.length > 1 && Boolean(progress);

    const motion = useMemo(() => {
      const layer = (i, outputRange) =>
        progress.interpolate({
          inputRange: [i - 1, i, i + 1],
          outputRange,
          extrapolate: 'clamp',
        });
      return {
        block: {
          opacity: phase(enter, 0.3, 0.7, [0, 1]),
          transform: [{ translateY: phase(enter, 0.3, 0.8, [20, 0]) }],
        },
        titles: titles.map((_, i) =>
          many
            ? {
                opacity: layer(i, [0, 1, 0]),
                transform: [{ translateY: layer(i, [line, 0, -line]) }],
              }
            : null,
        ),
        subtitles: subtitles.map((_, i) =>
          many
            ? {
                opacity: layer(i, [0, 1, 0]),
                transform: [{ translateY: layer(i, [10, 0, -10]) }],
              }
            : null,
        ),
      };
    }, [titles, subtitles, progress, enter, line, many]);

    const hide = i => ({
      accessibilityElementsHidden: i !== index,
      importantForAccessibility: i === index ? 'auto' : 'no-hide-descendants',
    });

    return (
      <Animated.View style={[styles.heading, motion.block]}>
        <View style={[styles.titleBox, { height: line }]}>
          {titles.map((text, i) => (
            <Animated.View
              key={text}
              {...hide(i)}
              style={[i > 0 && styles.layer, motion.titles[i]]}
            >
              <Title
                text={text}
                style={[styles.title, compact && styles.titleCompact]}
              />
            </Animated.View>
          ))}
        </View>
        <View style={many && styles.subtitleBox}>
          {subtitles.map((text, i) => (
            <Animated.Text
              key={text}
              {...hide(i)}
              numberOfLines={many ? 2 : undefined}
              style={[
                styles.subtitle,
                i > 0 && styles.layer,
                motion.subtitles[i],
              ]}
            >
              {text}
            </Animated.Text>
          ))}
        </View>
      </Animated.View>
    );
  },
);

const AuthLayout = ({
  title,
  subtitle,
  progress,
  index = 0,
  renderEmblem,
  onBack,
  tall = false,
  footer,
  children,
}) => {
  const insets = useSafeAreaInsets();
  const { height: screen } = useWindowDimensions();
  const enter = useAnimatedValue(0);
  const scrollY = useAnimatedValue(0);
  const [keyboard, setKeyboard] = useState(false);
  const scroll = useRef(null);
  const compact = screen < 700;
  const titles = useMemo(() => [].concat(title), [title]);
  const subtitles = useMemo(() => [].concat(subtitle), [subtitle]);
  const hero = Math.round(
    insets.top +
      clamp(screen * (tall ? 0.3 : 0.25), tall ? 196 : 168, tall ? 300 : 250),
  );

  useEffect(() => {
    Animated.timing(enter, {
      toValue: 1,
      duration: 1300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [enter]);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboard(true);
      // After the layout has shrunk, lift the focused field clear of the footer.
      requestAnimationFrame(() => {
        const input = TextInput.State.currentlyFocusedInput();
        if (input) {
          scroll.current?.scrollResponderScrollNativeHandleToKeyboard(
            input,
            CLEARANCE,
            true,
          );
        }
      });
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () =>
      setKeyboard(false),
    );
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: true,
      }),
    [scrollY],
  );

  const motion = useMemo(
    () => ({
      back: { opacity: phase(enter, 0.3, 0.7, [0, 1]) },
      footer: {
        opacity: phase(enter, 0.55, 0.9, [0, 1]),
        transform: [{ translateY: phase(enter, 0.55, 1, [36, 0]) }],
      },
      // The sky runs under the status bar until the form scrolls up beneath it.
      statusBar: {
        opacity: scrollY.interpolate({
          inputRange: [hero * 0.4, hero - insets.top],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        }),
      },
      items: Array.from({ length: 8 }, (_, i) => ({
        opacity: phase(enter, 0.35 + i * 0.05, 0.65 + i * 0.05, [0, 1]),
        transform: [
          {
            translateY: phase(enter, 0.35 + i * 0.05, 0.75 + i * 0.05, [28, 0]),
          },
        ],
      })),
    }),
    [enter, scrollY, hero, insets.top],
  );

  const emblem = useMemo(
    () => renderEmblem?.({ height: hero, top: insets.top, enter }),
    [renderEmblem, hero, insets.top, enter],
  );

  return (
    <View style={styles.root}>
      <StatusBar barStyle={tone.statusBar} />
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <Animated.ScrollView
          ref={scroll}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          overScrollMode="never"
          bounces={false}
        >
          <Sky
            height={hero}
            pan={progress}
            dawn={progress}
            enter={enter}
            emblem={emblem}
          >
            {!!onBack && (
              <Animated.View
                style={[styles.back, { top: insets.top + 8 }, motion.back]}
              >
                <TouchableOpacity
                  onPress={onBack}
                  hitSlop={HIT_SLOP}
                  style={styles.backButton}
                  accessibilityRole="button"
                  accessibilityLabel="Back"
                >
                  <Image source={BACK} style={styles.backIcon} />
                </TouchableOpacity>
              </Animated.View>
            )}
          </Sky>

          <View
            style={[
              styles.panel,
              !footer && { paddingBottom: insets.bottom + 28 },
            ]}
          >
            <Heading
              titles={titles}
              subtitles={subtitles}
              progress={progress}
              index={index}
              enter={enter}
              compact={compact}
            />
            {Children.map(
              children,
              (child, i) =>
                child && (
                  <Animated.View style={motion.items[Math.min(i, 7)]}>
                    {child}
                  </Animated.View>
                ),
            )}
          </View>
        </Animated.ScrollView>

        {/* Stays above the keyboard, so the main action is always in reach. */}
        {!!footer && (
          <Animated.View
            style={[
              styles.footer,
              !keyboard && { paddingBottom: insets.bottom + 16 },
              motion.footer,
            ]}
          >
            <LinearGradient colors={FADE} style={styles.fade} />
            {footer}
          </Animated.View>
        )}
      </KeyboardAvoidingView>

      {/* Keeps scrolled content out from under the status bar and nav buttons. */}
      <Animated.View
        style={[styles.statusBar, { height: insets.top }, motion.statusBar]}
      />
      {Platform.OS === 'android' && (
        <View style={[styles.navBar, { height: insets.bottom }]} />
      )}
    </View>
  );
};

export default AuthLayout;

const createStyles = () =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: tone.ground,
    },

    fill: {
      flex: 1,
    },

    scroll: {
      flexGrow: 1,
    },

    footer: {
      paddingTop: 8,
      paddingBottom: 12,
      paddingHorizontal: 16,
      backgroundColor: tone.ground,
    },

    fade: {
      position: 'absolute',
      top: -24,
      left: 0,
      right: 0,
      height: 24,
    },

    back: {
      position: 'absolute',
      left: 16,
    },

    backButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: tone.glassBorder,
      backgroundColor: tone.glass,
    },

    backIcon: {
      width: 20,
      height: 20,
      tintColor: tone.ink,
    },

    panel: {
      paddingBottom: 20,
      flexGrow: 1,
      paddingTop: 6,
      paddingHorizontal: 16,
      backgroundColor: tone.ground,
    },

    heading: {
      marginBottom: 24,
    },

    titleBox: {
      overflow: 'hidden',
    },

    layer: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
    },

    title: {
      color: tone.ink,
      fontFamily: typography.bold,
      fontSize: 32,
      lineHeight: 42,
      letterSpacing: 0.2,
    },

    titleCompact: {
      fontSize: 28,
      lineHeight: 36,
    },

    gold: {
      color: tone.accent,
    },

    subtitleBox: {
      minHeight: 44,
    },

    subtitle: {
      marginTop: 6,
      color: tone.muted,
      fontFamily: typography.regular,
      fontSize: 15,
      lineHeight: 22,
    },

    link: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: typography.regular,
      fontSize: typography.fontSize.label,
    },

    prompt: {
      color: tone.muted,
      fontFamily: typography.regular,
      fontSize: typography.fontSize.label,
    },

    linkButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 6,
      paddingVertical: 4,
    },

    linkIcon: {
      width: 16,
      height: 16,
      tintColor: tone.accent,
    },

    linkText: {
      color: tone.accent,
      fontFamily: typography.semiBold,
      fontSize: typography.fontSize.label,
    },

    statusBar: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      backgroundColor: tone.ground,
    },

    navBar: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: tone.ground,
    },
  });

const styles = createStyles();
