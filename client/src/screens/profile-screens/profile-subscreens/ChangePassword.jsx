/**
 * @file ChangePassword.jsx
 * @module screens/profile-screens/profile-subscreens/ChangePassword
 * @description Replace the password while signed in.
 */

import React, { useCallback, useRef } from 'react';
import { Keyboard } from 'react-native';
import { useDispatch } from 'react-redux';
import { changePassword } from '../../../redux/slices/Auth.slice';
import Collapse from '../../../utilities/custom-components/collapse/Collapse.util';
import InputField from '../../../utilities/custom-components/input-field/InputField.util';
import { useToast } from '../../../utilities/custom-components/toast/Toast.util';
import {
  PasswordChecklist,
  useForm,
  validateConfirmPassword,
  validateLoginPassword,
  validateNewPassword,
} from '../../../utilities/custom-components/validation/Validation.util';
import SubmitButton from '../../auth-screen/SubmitButton';
import SubscreenLayout from './SubscreenLayout';

const LOCK = require('../../../assets/icons/lock.png');
const CHECK = require('../../../assets/icons/check.png');
const INITIAL = { current: '', password: '', confirmPassword: '' };
const RULES = {
  current: validateLoginPassword,
  password: validateNewPassword,
  confirmPassword: validateConfirmPassword,
};
const SECRET = {
  leftIcon: LOCK,
  secureTextEntry: true,
  autoCapitalize: 'none',
};

const ChangePassword = ({ navigation }) => {
  const dispatch = useDispatch();
  const toast = useToast();
  const nextRef = useRef(null);
  const confirmRef = useRef(null);
  const { values, errors, attempt, change, blur, validate } = useForm(
    INITIAL,
    RULES,
  );

  const submit = useCallback(async () => {
    const form = validate();
    if (!form) return;
    Keyboard.dismiss();
    try {
      const { message } = await dispatch(
        changePassword({
          currentPassword: form.current,
          newPassword: form.password,
          confirmPassword: form.confirmPassword,
        }),
      ).unwrap();
      toast.success(message);
      navigation.goBack();
    } catch (error) {
      toast.error(error.message);
    }
  }, [dispatch, navigation, toast, validate]);

  const focusNext = useCallback(() => nextRef.current?.focus(), []);
  const focusConfirm = useCallback(() => confirmRef.current?.focus(), []);

  return (
    <SubscreenLayout
      title="Change password"
      onBack={navigation.goBack}
      footer={
        <SubmitButton title="Update password" icon={CHECK} onPress={submit} />
      }
    >
      <InputField
        {...SECRET}
        label="Current password"
        value={values.current}
        error={errors.current}
        attempt={attempt}
        onChangeText={change.current}
        onBlur={blur.current}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={focusNext}
      />
      <InputField
        {...SECRET}
        ref={nextRef}
        label="New password"
        value={values.password}
        error={errors.password}
        attempt={attempt}
        onChangeText={change.password}
        onBlur={blur.password}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={focusConfirm}
      />
      <Collapse open={values.password !== ''}>
        <PasswordChecklist value={values.password} />
      </Collapse>
      <InputField
        {...SECRET}
        ref={confirmRef}
        label="Confirm password"
        value={values.confirmPassword}
        error={errors.confirmPassword}
        attempt={attempt}
        onChangeText={change.confirmPassword}
        onBlur={blur.confirmPassword}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
    </SubscreenLayout>
  );
};

export default ChangePassword;
