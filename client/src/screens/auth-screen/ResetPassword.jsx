/**
 * @file ResetPassword.jsx
 * @module screens/auth-screen/ResetPassword
 * @description Step 3 of a password reset: choose the new password. When it is saved the lock in
 * the sky turns over to an open one before Log in opens with the email filled in.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard } from 'react-native';
import { useDispatch } from 'react-redux';
import { resetPassword } from '../../redux/slices/Auth.slice';
import Collapse from '../../utilities/custom-components/collapse/Collapse.util';
import SubmitButton from './SubmitButton';
import InputField from '../../utilities/custom-components/input-field/InputField.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import {
  PasswordChecklist,
  useForm,
  validateConfirmPassword,
  validateNewPassword,
} from '../../utilities/custom-components/validation/Validation.util';
import AuthLayout from './AuthLayout';
import HeroBadge from './HeroBadge';

const LOCK = require('../../assets/icons/lock.png');
const UNLOCK = require('../../assets/icons/unlock.png');
const CHECK = require('../../assets/icons/check.png');
const INITIAL = { password: '', confirmPassword: '' };
const RULES = {
  password: validateNewPassword,
  confirmPassword: validateConfirmPassword,
};
const SUCCESS_HOLD = 650;

const ResetPassword = ({ navigation, route }) => {
  const { email } = route.params;
  const dispatch = useDispatch();
  const toast = useToast();
  const [saved, setSaved] = useState(false);
  const timer = useRef(null);
  const { values, errors, attempt, change, blur, validate } = useForm(
    INITIAL,
    RULES,
  );
  const confirmRef = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const submit = useCallback(async () => {
    const form = validate();
    if (!form) return;
    Keyboard.dismiss();
    try {
      const { message } = await dispatch(
        resetPassword({
          email,
          newPassword: form.password,
          confirmPassword: form.confirmPassword,
        }),
      ).unwrap();
      toast.success(message);
      setSaved(true);
      timer.current = setTimeout(
        () => navigation.popTo('AuthHome', { email }),
        SUCCESS_HOLD,
      );
    } catch (error) {
      toast.error(error.message);
      // The one-time reset token ran out: start again with a new code.
      if (error.status === 401) navigation.popTo('ForgotPassword');
    }
  }, [dispatch, navigation, toast, validate, email]);

  const focusConfirm = useCallback(() => confirmRef.current?.focus(), []);

  const renderEmblem = useCallback(
    hero => (
      <HeroBadge icon={LOCK} swapIcon={UNLOCK} swapped={saved} {...hero} />
    ),
    [saved],
  );

  return (
    <AuthLayout
      title="New password"
      subtitle="Choose a password you have not used before."
      renderEmblem={renderEmblem}
      onBack={navigation.goBack}
      footer={
        <SubmitButton
          title="Reset password"
          icon={CHECK}
          disabled={saved}
          onPress={submit}
        />
      }
    >
      <InputField
        label="New password"
        leftIcon={LOCK}
        validLeftIcon={UNLOCK}
        secureTextEntry
        value={values.password}
        valid={!validateNewPassword(values.password)}
        error={errors.password}
        attempt={attempt}
        onChangeText={change.password}
        onBlur={blur.password}
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={focusConfirm}
      />
      <Collapse open={values.password !== ''}>
        <PasswordChecklist value={values.password} />
      </Collapse>
      <InputField
        ref={confirmRef}
        label="Confirm password"
        leftIcon={LOCK}
        validLeftIcon={UNLOCK}
        secureTextEntry
        value={values.confirmPassword}
        valid={!validateConfirmPassword(values.confirmPassword, values)}
        error={errors.confirmPassword}
        attempt={attempt}
        onChangeText={change.confirmPassword}
        onBlur={blur.confirmPassword}
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={submit}
      />
    </AuthLayout>
  );
};

export default ResetPassword;
