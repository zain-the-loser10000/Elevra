/**
 * @file useReduceMotion.hook.jsx
 * @module utilities/custom-hooks/custom-reduce-motion/useReduceMotion
 * @description True while the device's "reduce motion" accessibility setting is on, so screens
 * can show a still picture instead of an animation.
 */

import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export const useReduceMotion = () => {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then(enabled => mounted && setReduceMotion(enabled))
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion,
    );

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduceMotion;
};
