/**
 * @file Onboarding.jsx
 * @module screens/onboarding-screen/Onboarding
 * @description First-run tour of Elevra: six swipeable slides (welcome, goals, habits, to-dos,
 * journals, insights). Each has a Lottie animation that plays as the slide arrives, the glow
 * behind it changes with the slide, and a gold pill glides along the page dots as you swipe.
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  BackHandler,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useDispatch } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '../../utilities/custom-components/button/Button.util';
import { borderRadius, theme } from '../../styles/Themes';
import { useReduceMotion } from '../../utilities/custom-hooks/custom-reduce-motion/useReduceMotion.hook';
import { useResponsive } from '../../utilities/custom-hooks/custom-responsive/useResponsive.hook';
import { completeOnboarding } from '../../redux/slices/App.slice';
import LottieStage from './LottieStage';
import { SLIDES } from './onboarding.data';

const { colors, typography } = theme;

const CHEVRON = require('../../assets/icons/chevron-right.png');
const CONTINUE = require('../../assets/icons/continue.png');

// The four points of the logo star; stacked, they make the mark.
const MARK = [
  require('../../assets/splash/point-top.png'),
  require('../../assets/splash/point-right.png'),
  require('../../assets/splash/point-bottom.png'),
  require('../../assets/splash/point-left.png'),
];

const LAST = SLIDES.length - 1;
const HEADER = 56;

// Page dots: round dots 28 apart, and a 24-wide gold pill that sits over the current dot and
// stretches across to the next one while you swipe.
const DOT = 8;
const PILL = 24;
const STEP = 28;

/** One slide: the animation on top, its tag, title and description underneath. */
const Slide = ({
  slide,
  index,
  mode,
  reduceMotion,
  scrollX,
  width,
  styles,
}) => {
  // Scroll positions at which this slide sits `n` pages away from the middle.
  const at = (...pages) => pages.map(page => (index + page) * width);
  const follow = (pages, outputRange) =>
    scrollX.interpolate({
      inputRange: at(...pages),
      outputRange,
      extrapolate: 'clamp',
    });

  // The art lags behind the page and the words run ahead of it, which gives the swipe depth.
  const art = {
    opacity: follow([-0.75, 0, 0.75], [0, 1, 0]),
    transform: [
      { translateX: follow([-1, 0, 1], [-0.45 * width, 0, 0.45 * width]) },
      { scale: follow([-1, 0, 1], [0.78, 1, 0.78]) },
    ],
  };
  const copy = {
    opacity: follow([-0.6, 0, 0.6], [0, 1, 0]),
    transform: [
      { translateX: follow([-1, 0, 1], [0.3 * width, 0, -0.3 * width]) },
    ],
  };

  // Screen readers should only meet the slide that is in view, and skip the decoration.
  const inView = mode === 'play';

  return (
    <View
      style={styles.page}
      accessibilityElementsHidden={!inView}
      importantForAccessibility={inView ? 'auto' : 'no-hide-descendants'}
    >
      <Animated.View
        style={[styles.stage, art]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <LottieStage
          source={slide.animation}
          mode={mode}
          reduceMotion={reduceMotion}
          style={styles.lottie}
        />
      </Animated.View>

      <Animated.View style={[styles.copy, copy]}>
        <View style={styles.tag}>
          <View style={[styles.tagDot, { backgroundColor: slide.accent }]} />
          <Text style={styles.tagText}>{slide.tag}</Text>
        </View>

        <Text style={styles.title} maxFontSizeMultiplier={1.15}>
          {slide.title}
        </Text>

        <Text style={styles.description} maxFontSizeMultiplier={1.15}>
          {slide.description}
        </Text>
      </Animated.View>
    </View>
  );
};

const Onboarding = ({ navigation }) => {
  const dispatch = useDispatch();
  const responsive = useResponsive();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  // The pager and its pages span the screen minus the bars beside it (in landscape the system
  // navigation buttons can sit on one side).
  const width = responsive.width - insets.left - insets.right;
  const styles = createStyles({ ...responsive, pageWidth: width, insets });

  const scrollX = useRef(new Animated.Value(0)).current;
  const pager = useRef(null);
  const dragging = useRef(false);
  const timer = useRef(null);
  const pageRef = useRef(0); // the page the pager is on, to come back to after a resize

  // The slide nearest the middle is the one that plays; `settled` is where the pager last came to
  // rest, so the slide being swiped away keeps moving until it is fully out of sight.
  const [nearest, setNearest] = useState(0);
  const [settled, setSettled] = useState(0);

  // The page a scroll event describes, or null while the pager is mid-resize (right after a
  // rotation, say) and its offset still belongs to the old width.
  const pageOf = useCallback(
    ({ nativeEvent: { contentOffset, layoutMeasurement } }) =>
      Math.abs(layoutMeasurement.width - width) > 1
        ? null
        : Math.max(0, Math.min(LAST, Math.round(contentOffset.x / width))),
    [width],
  );

  // A new width means a new layout: the pager starts over on the page it was on.
  const start = useMemo(() => ({ x: pageRef.current * width, y: 0 }), [width]);

  useEffect(() => {
    scrollX.setValue(pageRef.current * width);
  }, [scrollX, width]);

  const settleSoon = useCallback(page => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSettled(page), 160);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
        useNativeDriver: true,
        listener: event => {
          const page = pageOf(event);
          if (page === null) return;
          pageRef.current = page;
          setNearest(page);
          if (!dragging.current) settleSoon(page);
        },
      }),
    [scrollX, pageOf, settleSoon],
  );

  const onScrollBeginDrag = () => {
    dragging.current = true;
    clearTimeout(timer.current);
  };

  const onScrollEndDrag = event => {
    dragging.current = false;
    const page = pageOf(event);
    if (page !== null) settleSoon(page);
  };

  const onMomentumScrollEnd = event => {
    const page = pageOf(event);
    if (page !== null) setSettled(page);
  };

  const goTo = useCallback(
    page => pager.current?.scrollTo({ x: page * width, animated: true }),
    [width],
  );

  const finish = useCallback(() => {
    dispatch(completeOnboarding());
    navigation.replace('Auth');
  }, [dispatch, navigation]);

  const next = useCallback(
    () => (nearest < LAST ? goTo(nearest + 1) : finish()),
    [nearest, goTo, finish],
  );

  const skip = useCallback(() => goTo(LAST), [goTo]);

  // The back button steps back through the slides before it leaves the app.
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (nearest === 0) return false;
        goTo(nearest - 1);
        return true;
      },
    );
    return () => subscription.remove();
  }, [nearest, goTo]);

  // The pill: two small capsules and a bar between them. The bar ends inside the straight part of
  // each capsule, so the three read as one shape. Moving the front capsule first, then the back
  // one, makes it stretch across to the next dot and shrink back.
  const pill = useMemo(() => {
    const inputRange = [];
    const left = [];
    const right = [];
    for (let k = 0; k <= LAST * 2; k += 1) {
      const page = Math.floor(k / 2);
      const halfway = k % 2 === 1;
      inputRange.push((k / 2) * width);
      left.push(page * STEP);
      right.push((halfway ? page + 1 : page) * STEP + PILL);
    }
    const along = outputRange =>
      scrollX.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });

    return {
      backCap: along(left),
      frontCap: along(right.map(edge => edge - PILL)),
      barShift: along(left.map((edge, k) => (edge + right[k]) / 2 - 0.5)),
      barStretch: along(left.map((edge, k) => right[k] - edge - 2 * DOT)),
    };
  }, [scrollX, width]);

  const towardsLast = outputRange =>
    scrollX.interpolate({
      inputRange: [(LAST - 1) * width, LAST * width],
      outputRange,
      extrapolate: 'clamp',
    });
  const nextOpacity = towardsLast([1, 0]);

  const modeOf = index => {
    if (index === nearest) return 'play';
    return index === settled ? 'keep' : 'blank';
  };

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="dark-content" />

      {SLIDES.map((slide, index) => (
        <Animated.View
          key={slide.key}
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: slide.background,
              opacity: scrollX.interpolate({
                inputRange: [
                  (index - 1) * width,
                  index * width,
                  (index + 1) * width,
                ],
                outputRange: [0, 0.55, 0],
                extrapolate: 'clamp',
              }),
            },
          ]}
        />
      ))}

      <View style={styles.content}>
        <View style={styles.header}>
          <View style={styles.brand}>
            <View style={styles.mark}>
              {MARK.map((source, index) => (
                <Image key={index} source={source} style={styles.markPoint} />
              ))}
            </View>
            <Text style={styles.brandName}>Elevra</Text>
          </View>

          <Animated.View
            style={{ opacity: nextOpacity }}
            pointerEvents={nearest === LAST ? 'none' : 'auto'}
          >
            <Button
              title="Skip"
              onPress={skip}
              width={80}
              buttonHeight={40}
              backgroundColor={colors.white}
              textColor={colors.black}
            />
          </Animated.View>
        </View>

        <Animated.ScrollView
          key={width}
          ref={pager}
          contentOffset={start}
          style={styles.pager}
          horizontal
          pagingEnabled
          bounces={false}
          overScrollMode="never"
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onScroll}
          onScrollBeginDrag={onScrollBeginDrag}
          onScrollEndDrag={onScrollEndDrag}
          onMomentumScrollEnd={onMomentumScrollEnd}
        >
          {SLIDES.map((slide, index) => (
            <Slide
              key={slide.key}
              slide={slide}
              index={index}
              mode={modeOf(index)}
              reduceMotion={reduceMotion}
              scrollX={scrollX}
              width={width}
              styles={styles}
            />
          ))}
        </Animated.ScrollView>

        <View style={styles.footer}>
          <View
            style={styles.dots}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {SLIDES.map((slide, index) => (
              <View
                key={slide.key}
                style={[styles.dot, { left: index * STEP + (PILL - DOT) / 2 }]}
              />
            ))}
            <Animated.View
              style={[
                styles.cap,
                { transform: [{ translateX: pill.backCap }] },
              ]}
            />
            <Animated.View
              style={[
                styles.bar,
                {
                  transform: [
                    { translateX: pill.barShift },
                    { scaleX: pill.barStretch },
                  ],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.cap,
                { transform: [{ translateX: pill.frontCap }] },
              ]}
            />
          </View>

          <View style={styles.buttonArea}>
            <Button
              title={nearest === LAST ? 'Get started' : 'Next'}
              onPress={next}
              width="100%"
              buttonHeight={50}
              backgroundColor={colors.gold}
              textColor={colors.dark}
              icon={nearest === LAST ? CONTINUE : CHEVRON}
              iconPosition="right"
              iconColor={colors.ink}
              borderRadius={borderRadius.circle}
            />
          </View>
        </View>
      </View>
    </View>
  );
};

export default Onboarding;

const createStyles = ({ width, pageWidth, height, isLandscape, insets }) => {
  const unit = Math.min(width, height);
  // A phone on its side has little height to spare, so its text is set a little smaller.
  const compact = isLandscape && height < 560;
  const titleSize = compact ? 24 : Math.min(32, Math.max(26, unit * 0.078));
  const titleLine = Math.round(titleSize * 1.2);

  return StyleSheet.create({
    /* Screen and backdrop */

    screen: {
      flex: 1,
      backgroundColor: theme.tones.auth.ground,
    },

    content: {
      flex: 1,
      paddingLeft: insets.left,
      paddingRight: insets.right,
    },

    /* Header */

    header: {
      height: HEADER,
      marginTop: insets.top,
      paddingHorizontal: 24,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    brand: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },

    mark: {
      width: 20,
      height: 30,
    },

    markPoint: {
      position: 'absolute',
      top: 0,
      left: 0,
      width: 20,
      height: 30,
    },

    brandName: {
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 22,
      letterSpacing: 0.4,
    },

    /* Slides */

    pager: {
      flex: 1,
    },

    // Portrait stacks the animation over the words; landscape puts them side by side.
    page: {
      width: pageWidth,
      flexDirection: isLandscape ? 'row' : 'column',
    },

    stage: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 12,
    },

    lottie: {
      width: '100%',
      maxWidth: 480,
      maxHeight: '100%',
      aspectRatio: 1,
    },

    // Portrait: tall enough for the tag, a two-line title and a three-line description, so on every
    // slide the tag starts at the same height and the page does not jump as you swipe.
    copy: {
      paddingHorizontal: 28,
      paddingBottom: 12,
      ...(isLandscape
        ? { flex: 1, justifyContent: 'center' }
        : {
            minHeight: 140 + 2 * titleLine,
            width: '100%',
            maxWidth: 560,
            alignSelf: 'center',
          }),
    },

    tag: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 6,
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: colors.white,
    },

    tagDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
    },

    tagText: {
      color: colors.textMuted,
      fontFamily: typography.semiBold,
      fontSize: 12,
      letterSpacing: 1.2,
      textTransform: 'uppercase',
    },

    title: {
      marginTop: compact ? 10 : 14,
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: titleSize,
      lineHeight: titleLine,
    },

    description: {
      marginTop: compact ? 8 : 10,
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: compact ? 15 : 16,
      lineHeight: compact ? 22 : 24,
      textAlign: 'justify',
    },

    /* Footer: page dots and the main button */

    footer: {
      alignItems: 'center',
      gap: 22,
      paddingTop: 12,
      paddingHorizontal: 24,
      paddingBottom: Math.max(insets.bottom, 12) + 8,
    },

    dots: {
      width: LAST * STEP + PILL,
      height: DOT,
    },

    dot: {
      position: 'absolute',
      top: 0,
      width: DOT,
      height: DOT,
      borderRadius: DOT / 2,
      backgroundColor: colors.textFaint,
    },

    cap: {
      position: 'absolute',
      top: 0,
      left: 0,
      width: PILL,
      height: DOT,
      borderRadius: DOT / 2,
      backgroundColor: colors.gold,
    },

    bar: {
      position: 'absolute',
      top: 0,
      left: 0,
      width: 1,
      height: DOT,
      backgroundColor: colors.gold,
    },

    buttonArea: {
      width: '100%',
      maxWidth: 420,
    },
  });
};
