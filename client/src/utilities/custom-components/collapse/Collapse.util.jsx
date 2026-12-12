/**
 * @file Collapse.util.jsx
 * @module utilities/custom-components/collapse/Collapse
 * @description Shows or hides its children by unfolding them: the height grows to fit while the
 * content swings down from its top edge and fades in, and folds back the same way. `delay`
 * staggers several of them. Hidden children stay mounted (a form keeps what was typed) but
 * cannot be touched or reached by screen readers.
 */

import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Animated, Easing, StyleSheet, useAnimatedValue } from 'react-native';

const EASE = Easing.bezier(0.22, 1, 0.36, 1);

const Collapse = ({ open, delay = 0, duration = 460, children, style }) => {
  const [height, setHeight] = useState(0);
  const [settled, setSettled] = useState(open);
  // Height is layout, so it needs the JS driver; the rest runs on the native one.
  const size = useAnimatedValue(open ? 1 : 0);
  const show = useAnimatedValue(open ? 1 : 0);

  useEffect(() => {
    setSettled(false);
    const config = { toValue: open ? 1 : 0, duration, delay, easing: EASE };
    const animation = Animated.parallel([
      Animated.timing(size, { ...config, useNativeDriver: false }),
      Animated.timing(show, { ...config, useNativeDriver: true }),
    ]);
    animation.start(({ finished }) => finished && setSettled(open));
    return () => animation.stop();
  }, [open, delay, duration, size, show]);

  const measure = useCallback(
    event => setHeight(event.nativeEvent.layout.height),
    [],
  );

  const motion = useMemo(
    () => ({
      box: {
        height: size.interpolate({
          inputRange: [0, 1],
          outputRange: [0, height],
        }),
      },
      content: {
        opacity: show,
        transform: [
          { perspective: 900 },
          {
            rotateX: show.interpolate({
              inputRange: [0, 1],
              outputRange: ['-80deg', '0deg'],
            }),
          },
          {
            scale: show.interpolate({
              inputRange: [0, 1],
              outputRange: [0.94, 1],
            }),
          },
        ],
      },
    }),
    [size, show, height],
  );

  // Until it is measured, open content sizes the box itself.
  const measured = height > 0;
  let box = open ? null : styles.zero;
  if (measured) box = motion.box;

  return (
    <Animated.View
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      style={[
        box,
        settled && open ? styles.visible : styles.clip,
        !open && styles.off,
        style,
      ]}
    >
      <Animated.View
        onLayout={measure}
        style={[(measured || !open) && styles.content, motion.content]}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
};

export default memo(Collapse);

const styles = StyleSheet.create({
  zero: {
    height: 0,
  },

  clip: {
    overflow: 'hidden',
  },

  visible: {
    overflow: 'visible',
  },

  off: {
    pointerEvents: 'none',
  },

  content: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    transformOrigin: 'top',
  },
});
