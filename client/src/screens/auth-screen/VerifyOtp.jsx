/**
 * @file VerifyOtp.jsx
 * @module screens/auth-screen/VerifyOtp
 * @description Step 2 of a password reset: check the emailed code. The code is sent as soon as
 * the sixth character is in; the tiles orbit while the server checks, gather into a star when it
 * is right and shake back into a row when it is not. A draining bar shows how long the code
 * lasts, and a new one can be asked for after a short wait.
 */

import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  StyleSheet,
  Text,
  View,
  useAnimatedValue,
} from 'react-native';
import { useDispatch } from 'react-redux';
import { forgotPassword, verifyResetOtp } from '../../redux/slices/Auth.slice';
import SubmitButton from './SubmitButton';
import OtpField from '../../utilities/custom-components/otp-field/OtpField.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import {
  useForm,
  validateOtp,
} from '../../utilities/custom-components/validation/Validation.util';
import { theme } from '../../styles/Themes';
import AuthLayout, { AuthLink } from './AuthLayout';
import HeroBadge from './HeroBadge';

const { colors, typography, tones } = theme;
const tone = tones.auth;

const EMAIL = require('../../assets/icons/email.png');
const CHECK = require('../../assets/icons/check.png');
const REFRESH = require('../../assets/icons/refresh.png');
const INITIAL = { otp: '' };
const RULES = { otp: validateOtp };
const RESEND_AFTER = 30;
const AUTO_SUBMIT = 300;
const SUCCESS_HOLD = 750;

const clock = seconds =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

// Own component so the ticking clock re-renders nothing else.
const ResendCode = memo(({ expiresIn = 120, onResend }) => {
  const [started, setStarted] = useState(Date.now);
  const [now, setNow] = useState(started);
  const drain = useAnimatedValue(1);
  const spin = useAnimatedValue(0);
  const elapsed = Math.floor((now - started) / 1000);
  const left = Math.max(0, expiresIn - elapsed);
  const wait = Math.max(0, RESEND_AFTER - elapsed);
  const done = left === 0 && wait === 0;

  useEffect(() => {
    if (done) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [done]);

  useEffect(() => {
    drain.setValue(1);
    const run = Animated.timing(drain, {
      toValue: 0,
      duration: expiresIn * 1000,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    run.start();
    return () => run.stop();
  }, [drain, started, expiresIn]);

  const motion = useMemo(
    () => ({
      bar: {
        backgroundColor: drain.interpolate({
          inputRange: [0, 0.2, 1],
          outputRange: [tone.error, colors.gold, colors.gold],
        }),
        transform: [{ scaleX: drain }],
      },
      icon: {
        transform: [
          {
            rotate: spin.interpolate({
              inputRange: [0, 1],
              outputRange: ['0deg', '360deg'],
            }),
          },
        ],
      },
    }),
    [drain, spin],
  );

  const resend = useCallback(async () => {
    spin.setValue(0);
    Animated.timing(spin, {
      toValue: 1,
      duration: 700,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
    if (!(await onResend())) return;
    const time = Date.now();
    setStarted(time);
    setNow(time);
  }, [onResend, spin]);

  return (
    <View style={styles.resend}>
      <View style={styles.timer}>
        <Text style={styles.note}>
          {left ? `Code expires in ${clock(left)}` : 'This code has expired.'}
        </Text>
        <View style={styles.track}>
          <Animated.View style={[styles.bar, motion.bar]} />
        </View>
      </View>
      {wait ? (
        <Text style={[styles.note, styles.wait]}>Resend in {wait}s</Text>
      ) : (
        <AuthLink
          prompt="Didn't get it?"
          title="Resend code"
          icon={REFRESH}
          iconStyle={motion.icon}
          onPress={resend}
        />
      )}
    </View>
  );
});

const VerifyOtp = ({ navigation, route }) => {
  const { email, expiresIn } = route.params;
  const dispatch = useDispatch();
  const toast = useToast();
  const { values, errors, attempt, change, validate, reset } = useForm(
    INITIAL,
    RULES,
  );
  const [status, setStatus] = useState('idle');
  const [refused, setRefused] = useState({ message: '', count: 0 });
  const busy = useRef(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const submit = useCallback(async () => {
    clearTimeout(timer.current);
    const form = validate();
    if (!form || busy.current) return;
    busy.current = true;
    Keyboard.dismiss();
    setStatus('verifying');
    try {
      const { message } = await dispatch(
        verifyResetOtp({ email, otp: form.otp }),
      ).unwrap();
      setStatus('success');
      toast.success(message);
      timer.current = setTimeout(
        () => navigation.replace('ResetPassword', { email }),
        SUCCESS_HOLD,
      );
    } catch (error) {
      busy.current = false;
      setStatus('idle');
      setRefused(prev => ({ message: error.message, count: prev.count + 1 }));
      toast.error(error.message);
    }
  }, [dispatch, navigation, toast, validate, email]);

  const handleChange = useCallback(
    text => {
      change.otp(text);
      setRefused(prev => (prev.message ? { ...prev, message: '' } : prev));
      clearTimeout(timer.current);
      if (text.length === 6) timer.current = setTimeout(submit, AUTO_SUBMIT);
    },
    [change, submit],
  );

  const resend = useCallback(async () => {
    try {
      const { message } = await dispatch(forgotPassword({ email })).unwrap();
      toast.success(message);
      reset();
      setRefused(prev => ({ ...prev, message: '' }));
      return true;
    } catch (error) {
      toast.error(error.message);
      return false;
    }
  }, [dispatch, toast, reset, email]);

  const renderEmblem = useCallback(
    hero => <HeroBadge icon={EMAIL} {...hero} />,
    [],
  );

  return (
    <AuthLayout
      title="Check your email"
      subtitle={`Enter the 6-character code we sent to\n${email}`}
      renderEmblem={renderEmblem}
      onBack={navigation.goBack}
      footer={
        <SubmitButton
          title="Verify code"
          icon={CHECK}
          disabled={status === 'success'}
          onPress={submit}
        />
      }
    >
      <OtpField
        value={values.otp}
        error={errors.otp || refused.message}
        attempt={attempt + refused.count}
        status={status}
        onChangeText={handleChange}
        onSubmitEditing={submit}
        returnKeyType="done"
        autoFocus
      />
      <ResendCode expiresIn={expiresIn} onResend={resend} />
    </AuthLayout>
  );
};

export default VerifyOtp;

const styles = StyleSheet.create({
  resend: {
    alignItems: 'center',
    marginTop: 8,
  },

  timer: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 10,
  },

  track: {
    width: '60%',
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: tone.glassBorder,
  },

  bar: {
    flex: 1,
    transformOrigin: 'left',
  },

  note: {
    color: tone.muted,
    fontFamily: typography.regular,
    fontSize: typography.fontSize.label,
  },

  wait: {
    marginTop: 8,
    lineHeight: 36,
  },
});
