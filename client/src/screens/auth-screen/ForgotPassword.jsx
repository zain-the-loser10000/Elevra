/**
 * @file ForgotPassword.jsx
 * @module screens/auth-screen/ForgotPassword
 * @description Step 1 of a password reset: email a code to the account. Once it is sent the key
 * orb flies up out of the sky before the code screen opens.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet } from 'react-native';
import { useDispatch } from 'react-redux';
import { forgotPassword } from '../../redux/slices/Auth.slice';
import SubmitButton from './SubmitButton';
import InputField from '../../utilities/custom-components/input-field/InputField.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import {
  useForm,
  validateEmail,
} from '../../utilities/custom-components/validation/Validation.util';
import AuthLayout, { AuthLink } from './AuthLayout';
import HeroBadge from './HeroBadge';

const EMAIL = require('../../assets/icons/email.png');
const KEY = require('../../assets/icons/key.png');
const SEND = require('../../assets/icons/send.png');
const RULES = { email: validateEmail };
const LAUNCH = 480;

const ForgotPassword = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const toast = useToast();
  const [initial] = useState(() => ({ email: route.params?.email ?? '' }));
  const [launch, setLaunch] = useState(false);
  const timer = useRef(null);
  const { values, errors, attempt, change, blur, validate } = useForm(
    initial,
    RULES,
  );

  useEffect(() => () => clearTimeout(timer.current), []);

  // The key flies back in when the user returns from the code screen.
  useEffect(
    () => navigation.addListener('focus', () => setLaunch(false)),
    [navigation],
  );

  const submit = useCallback(async () => {
    const form = validate();
    if (!form) return;
    Keyboard.dismiss();
    const email = form.email.trim();
    try {
      const { message, expiresIn } = await dispatch(
        forgotPassword({ email }),
      ).unwrap();
      toast.success(message);
      setLaunch(true);
      timer.current = setTimeout(() => {
        navigation.navigate('VerifyOtp', { email, expiresIn });
      }, LAUNCH);
    } catch (error) {
      toast.error(error.message);
    }
  }, [dispatch, navigation, toast, validate]);

  const renderEmblem = useCallback(
    hero => <HeroBadge icon={KEY} launch={launch} {...hero} />,
    [launch],
  );

  return (
    <AuthLayout
      title="Forgot password?"
      subtitle="Enter your account email and we will send you a code."
      renderEmblem={renderEmblem}
      onBack={navigation.goBack}
      footer={<SubmitButton title="Send code" icon={SEND} onPress={submit} />}
    >
      <InputField
        label="Email address"
        leftIcon={EMAIL}
        value={values.email}
        valid={!validateEmail(values.email)}
        error={errors.email}
        attempt={attempt}
        onChangeText={change.email}
        onBlur={blur.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="send"
        onSubmitEditing={submit}
      />
      <AuthLink
        prompt="Remembered it?"
        title="Back to log in"
        onPress={navigation.goBack}
        style={styles.back}
      />
    </AuthLayout>
  );
};

export default ForgotPassword;

const styles = StyleSheet.create({
  back: {
    marginTop: 4,
  },
});
