/**
 * @file VerifyEmail.jsx
 * @module screens/profile-screens/profile-subscreens/VerifyEmail
 * @description Send a 6-character code to the signed-in email, then confirm it.
 */

import React, { useCallback, useState } from 'react';
import { Image, Keyboard, StyleSheet, Text } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import {
  selectUser,
  sendEmailVerification,
  verifyEmail,
} from '../../../redux/slices/Auth.slice';
import { theme } from '../../../styles/Themes';
import OtpField from '../../../utilities/custom-components/otp-field/OtpField.util';
import { useToast } from '../../../utilities/custom-components/toast/Toast.util';
import {
  useForm,
  validateOtp,
} from '../../../utilities/custom-components/validation/Validation.util';
import SubmitButton from '../../auth-screen/SubmitButton';
import SubscreenLayout from './SubscreenLayout';

const { colors, typography } = theme;

const AVATAR = require('../../../assets/placeholder/avatar.png');
const SEND = require('../../../assets/icons/send.png');
const CHECK = require('../../../assets/icons/check.png');
const INITIAL = { otp: '' };
const RULES = { otp: validateOtp };

const VerifyEmail = ({ navigation }) => {
  const dispatch = useDispatch();
  const toast = useToast();
  const user = useSelector(selectUser);
  const [sent, setSent] = useState(false);
  const { values, errors, attempt, change, validate } = useForm(INITIAL, RULES);
  const verified = user?.isEmailVerified;

  const run = useCallback(
    async action => {
      try {
        const { message } = await dispatch(action).unwrap();
        toast.success(message);
        return true;
      } catch (error) {
        toast.error(error.message);
        return false;
      }
    },
    [dispatch, toast],
  );

  const send = useCallback(async () => {
    if (await run(sendEmailVerification())) setSent(true);
  }, [run]);

  const confirm = useCallback(() => {
    const form = validate();
    if (!form) return;
    Keyboard.dismiss();
    run(verifyEmail({ otp: form.otp }));
  }, [run, validate]);

  let footer = null;
  if (!verified) {
    footer = sent ? (
      <SubmitButton title="Verify email" icon={CHECK} onPress={confirm} />
    ) : (
      <SubmitButton title="Send code" icon={SEND} onPress={send} />
    );
  }

  return (
    <SubscreenLayout
      title="Verify email"
      onBack={navigation.goBack}
      footer={footer}
    >
      <Image source={AVATAR} style={styles.mascot} />
      <Text style={styles.text}>
        {verified
          ? 'Your email is verified.'
          : sent
          ? `Enter the code we sent to ${user?.email}.`
          : `We will send a 6-character code to ${user?.email}.`}
      </Text>
      {sent && !verified && (
        <OtpField
          value={values.otp}
          error={errors.otp}
          attempt={attempt}
          onChangeText={change.otp}
          onSubmitEditing={confirm}
          autoFocus
        />
      )}
    </SubscreenLayout>
  );
};

export default VerifyEmail;

const createStyles = () =>
  StyleSheet.create({
    mascot: {
      alignSelf: 'center',
      width: 140,
      height: 140,
      borderRadius: 70,
    },

    text: {
      marginVertical: 18,
      textAlign: 'center',
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 14,
    },
  });

const styles = createStyles();
