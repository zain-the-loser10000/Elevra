/**
 * @file Auth.jsx
 * @module screens/auth-screen/Auth
 * @description Log in and sign up on one screen. Switching tabs stretches the liquid tab, pans the
 * forest and warms the sky to dawn, rolls the heading over and reshapes the form. The star rises
 * one step for every finished field. A new account, or a finished password reset, lands back on
 * Log in with the email filled in.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Keyboard, StyleSheet, useAnimatedValue } from 'react-native';
import SubmitButton from './SubmitButton';
import SegmentedControl from '../../utilities/custom-components/segmented-control/SegmentedControl.util';
import AuthForm from './AuthForm';
import AuthLayout from './AuthLayout';
import RisingStar from './RisingStar';

const ARROW = require('../../assets/icons/arrow-right.png');
const USER_PLUS = require('../../assets/icons/user-plus.png');
const TABS = ['Log in', 'Sign up'];
const BUTTON_TITLES = ['Log in', 'Create account'];
const BUTTON_ICONS = [ARROW, USER_PLUS];
const TITLES = ['Welcome Back', 'Create Account'];
const SUBTITLES = [
  'Log in to pick up right where you left off.',
  'Start your free 15-day trial in under a minute.',
];

const Auth = ({ navigation, route }) => {
  const [index, setIndex] = useState(0);
  const [prefill, setPrefill] = useState(null);
  const [star, setStar] = useState({ lit: 0, complete: false });
  const progress = useAnimatedValue(0);
  const form = useRef(null);

  const submit = useCallback(() => form.current?.submit(), []);

  const switchTo = useCallback(next => {
    Keyboard.dismiss();
    setIndex(next);
  }, []);

  // Starts with the render that reshapes the form, so every part moves together.
  useEffect(() => {
    Animated.spring(progress, {
      toValue: index,
      friction: 10,
      tension: 42,
      useNativeDriver: true,
    }).start();
  }, [progress, index]);

  useEffect(() => {
    const email = route.params?.email;
    if (!email) return;
    setPrefill({ email });
    switchTo(0);
  }, [route.params, switchTo]);

  const onRegistered = useCallback(
    email => {
      setPrefill({ email });
      switchTo(0);
    },
    [switchTo],
  );

  const onProgress = useCallback(
    (lit, complete) =>
      setStar(prev =>
        prev.lit === lit && prev.complete === complete
          ? prev
          : { lit, complete },
      ),
    [],
  );

  const renderEmblem = useCallback(
    hero => <RisingStar lit={star.lit} complete={star.complete} {...hero} />,
    [star],
  );

  return (
    <AuthLayout
      title={TITLES}
      subtitle={SUBTITLES}
      progress={progress}
      index={index}
      renderEmblem={renderEmblem}
      tall
      footer={
        <SubmitButton
          title={BUTTON_TITLES}
          icon={BUTTON_ICONS}
          progress={progress}
          index={index}
          onPress={submit}
        />
      }
    >
      <SegmentedControl
        options={TABS}
        index={index}
        onChange={switchTo}
        style={styles.tabs}
        height={52}
      />
      <AuthForm
        ref={form}
        index={index}
        progress={progress}
        navigation={navigation}
        prefill={prefill}
        onRegistered={onRegistered}
        onProgress={onProgress}
      />
    </AuthLayout>
  );
};

export default Auth;

const styles = StyleSheet.create({
  tabs: {
    marginBottom: 26,
  },
});
