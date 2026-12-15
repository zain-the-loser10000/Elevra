/**
 * @file AuthForm.jsx
 * @module screens/auth-screen/AuthForm
 * @description One form that changes shape between log in (`index` 0) and sign up (1): the email
 * and password fields stay put, keeping what was typed, while the name, confirm and terms rows
 * unfold one after another (and the forgot link folds away); the button's label rolls over and
 * Auth draws the button and calls `submit` through the ref. Each finished field is reported through `onProgress(lit, complete)` so the
 * star above can rise. Log in opens Main, or the recovery screen for a deleted account; a new account hands its
 * email to `onRegistered`.
 */

import React, {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Animated, Keyboard, StyleSheet, View } from 'react-native';
import { useDispatch } from 'react-redux';
import { loginUser, registerUser } from '../../redux/slices/Auth.slice';
import LegalSheet from '../legal-screens/LegalSheet';
import { LEGAL_LINKS } from '../legal-screens/legal.data';
import Checkbox from '../../utilities/custom-components/checkbox/Checkbox.util';
import Collapse from '../../utilities/custom-components/collapse/Collapse.util';
import InputField from '../../utilities/custom-components/input-field/InputField.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import {
  PasswordChecklist,
  useForm,
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validateLoginPassword,
  validateNewPassword,
  validateTerms,
} from '../../utilities/custom-components/validation/Validation.util';
import { AuthLink } from './AuthLayout';

const USER = require('../../assets/icons/user.png');
const EMAIL = require('../../assets/icons/email.png');
const LOCK = require('../../assets/icons/lock.png');
const UNLOCK = require('../../assets/icons/unlock.png');

const INITIAL = {
  fullName: '',
  email: '',
  password: '',
  confirmPassword: '',
  acceptTerms: false,
};
const LOGIN_RULES = { email: validateEmail, password: validateLoginPassword };
const SIGNUP_RULES = {
  fullName: validateFullName,
  email: validateEmail,
  password: validateNewPassword,
  confirmPassword: validateConfirmPassword,
  acceptTerms: validateTerms,
};
const TERMS = 'I accept the Terms & Conditions and Privacy Policy';
const TERMS_LINKS = ['Terms & Conditions', 'Privacy Policy'];

const AuthForm = (
  { index, progress, navigation, prefill, onRegistered, onProgress },
  ref,
) => {
  const dispatch = useDispatch();
  const toast = useToast();
  const signup = index === 1;
  const {
    values,
    errors,
    attempt,
    change,
    blur,
    validate,
    getValues,
    reset,
    clearErrors,
  } = useForm(INITIAL, signup ? SIGNUP_RULES : LOGIN_RULES);
  const [legal, setLegal] = useState(null);
  const openLegal = useCallback(text => setLegal(LEGAL_LINKS[text]), []);
  const closeLegal = useCallback(() => setLegal(null), []);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  // Errors belong to the mode they were found in.
  useEffect(() => {
    clearErrors();
  }, [index, clearErrors]);

  // A new account or a password reset comes back here with its email.
  useEffect(() => {
    if (!prefill) return;
    change.email(prefill.email);
    change.password('');
  }, [prefill, change]);

  const ok = {
    fullName: !validateFullName(values.fullName),
    email: !validateEmail(values.email),
    password: signup
      ? !validateNewPassword(values.password)
      : values.password !== '',
    confirm: !validateConfirmPassword(values.confirmPassword, values),
  };
  const lit = signup
    ? [ok.fullName, ok.email, ok.password, ok.confirm].filter(Boolean).length
    : (ok.email ? 2 : 0) + (ok.password ? 2 : 0);
  const complete = lit === 4 && (!signup || values.acceptTerms);

  useEffect(() => {
    onProgress(lit, complete);
  }, [onProgress, lit, complete]);

  const submit = useCallback(async () => {
    const form = validate();
    if (!form) return;
    Keyboard.dismiss();
    const email = form.email.trim();
    try {
      if (signup) {
        const { message } = await dispatch(
          registerUser({
            fullName: form.fullName.trim(),
            email,
            password: form.password,
            isTermCondition: form.acceptTerms,
          }),
        ).unwrap();
        toast.success(message);
        reset({ email });
        onRegistered(email);
      } else {
        const { message } = await dispatch(
          loginUser({ email, password: form.password }),
        ).unwrap();
        toast.success(message);
        navigation.replace('Main');
      }
    } catch (error) {
      if (error.code === 'ACCOUNT_DELETED') {
        navigation.navigate('RecoverAccount', { password: form.password });
      } else {
        toast.error(error.message);
      }
    }
  }, [validate, signup, dispatch, toast, reset, onRegistered, navigation]);

  useImperativeHandle(ref, () => ({ submit }), [submit]);

  const focusEmail = useCallback(() => emailRef.current?.focus(), []);
  const focusPassword = useCallback(() => passwordRef.current?.focus(), []);
  const focusConfirm = useCallback(() => confirmRef.current?.focus(), []);
  const openForgot = useCallback(
    () =>
      navigation.navigate('ForgotPassword', {
        email: getValues().email.trim(),
      }),
    [navigation, getValues],
  );

  // Fades out with the switch to sign up.
  const forgot = useMemo(
    () => (
      <Animated.View
        accessibilityElementsHidden={signup}
        importantForAccessibility={signup ? 'no-hide-descendants' : 'auto'}
        style={[
          signup && styles.off,
          {
            opacity: progress.interpolate({
              inputRange: [0, 0.5],
              outputRange: [1, 0],
              extrapolate: 'clamp',
            }),
          },
        ]}
      >
        <AuthLink title="Forgot password?" onPress={openForgot} />
      </Animated.View>
    ),
    [signup, progress, openForgot],
  );

  // Rows unfold top to bottom and fold back bottom to top.
  const stagger = order => (signup ? order * 70 : (3 - order) * 50);

  return (
    <View testID="auth-form">
      <Collapse open={signup} delay={stagger(0)}>
        <InputField
          label="Full name"
          leftIcon={USER}
          value={values.fullName}
          valid={ok.fullName}
          error={errors.fullName}
          attempt={attempt}
          onChangeText={change.fullName}
          onBlur={blur.fullName}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={focusEmail}
          height={44}
        />
      </Collapse>
      <InputField
        ref={emailRef}
        label="Email address"
        leftIcon={EMAIL}
        value={values.email}
        valid={ok.email}
        error={errors.email}
        attempt={attempt}
        onChangeText={change.email}
        onBlur={blur.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={focusPassword}
        height={44}
      />
      <InputField
        ref={passwordRef}
        label="Password"
        leftIcon={LOCK}
        validLeftIcon={UNLOCK}
        secureTextEntry
        value={values.password}
        valid={signup && ok.password}
        error={errors.password}
        attempt={attempt}
        onChangeText={change.password}
        onBlur={blur.password}
        autoCapitalize="none"
        autoComplete={signup ? 'new-password' : 'current-password'}
        textContentType={signup ? 'newPassword' : 'password'}
        returnKeyType={signup ? 'next' : 'done'}
        submitBehavior={signup ? 'submit' : 'blurAndSubmit'}
        onSubmitEditing={signup ? focusConfirm : submit}
        footer={forgot}
        height={44}
      />
      <Collapse open={signup && values.password !== ''}>
        <PasswordChecklist value={values.password} />
      </Collapse>
      <Collapse open={signup} delay={stagger(1)}>
        <InputField
          ref={confirmRef}
          label="Confirm password"
          leftIcon={LOCK}
          validLeftIcon={UNLOCK}
          secureTextEntry
          value={values.confirmPassword}
          valid={ok.confirm}
          error={errors.confirmPassword}
          attempt={attempt}
          onChangeText={change.confirmPassword}
          onBlur={blur.confirmPassword}
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitEditing={submit}
          height={44}
        />
      </Collapse>
      <Collapse open={signup} delay={stagger(2)}>
        <Checkbox
          label={TERMS}
          accent={TERMS_LINKS}
          onAccentPress={openLegal}
          checked={values.acceptTerms}
          error={errors.acceptTerms}
          onChange={change.acceptTerms}
        />
      </Collapse>
      <LegalSheet kind={legal} onClose={closeLegal} />
    </View>
  );
};

export default memo(forwardRef(AuthForm));

const styles = StyleSheet.create({
  off: {
    pointerEvents: 'none',
  },
});
