/**
 * @file RecoverAccount.jsx
 * @module screens/auth-screen/RecoverAccount
 * @description Where a deleted account lands while it can still be recovered. The password is
 * checked, then IdentityCheck matches a selfie video with a government ID. An approved appeal
 * waits 24 hours, after which logging in brings everything back.
 */

import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { loginUser } from '../../redux/slices/Auth.slice';
import { theme } from '../../styles/Themes';
import Checkbox from '../../utilities/custom-components/checkbox/Checkbox.util';
import InputField from '../../utilities/custom-components/input-field/InputField.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import AuthLayout, { AuthLink } from './AuthLayout';
import HeroBadge from './HeroBadge';
import SubmitButton from './SubmitButton';

const { colors, typography, tones } = theme;
const tone = tones.auth;

const REFRESH = require('../../assets/icons/refresh.png');
const CAMERA = require('../../assets/icons/camera.png');
const LOCK = require('../../assets/icons/lock.png');
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const CONSENT =
  'I agree that my ID photo and selfie video are sent to Google AI to verify me. Elevra does not save them.';

const renderEmblem = hero => <HeroBadge icon={REFRESH} {...hero} />;

const moment = date =>
  `${date.toDateString()}, ${date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })}`;

/** What the card says for each state of the account. */
const describe = ({ recoverUntil, recoverAt }) => {
  if (!recoverAt) {
    const until = new Date(recoverUntil);
    const days = Math.max(1, Math.ceil((until - Date.now()) / DAY_MS));
    return {
      heading: days === 1 ? '1 day left' : `${days} days left`,
      text: `Verify it is you by ${until.toDateString()} with your CNIC, passport or other government ID and a short selfie video. After that your data is erased for good.`,
    };
  }
  const at = new Date(recoverAt);
  const left = at - Date.now();
  // Rounded, so a phone clock a few seconds behind does not turn 24 hours into 25.
  const hours = Math.max(1, Math.round(left / HOUR_MS));
  if (left <= 0) {
    return {
      heading: 'Your account is ready',
      text: 'Log in to get your goals, habits, tasks, journal and insights back.',
    };
  }
  return {
    heading: 'Appeal approved',
    text: `Your account will be restored on ${moment(at)}, in about ${
      hours === 1 ? '1 hour' : `${hours} hours`
    }. Log in after that. Did not ask for this? Reset your password to cancel it.`,
  };
};

const RecoverAccount = ({ navigation, route }) => {
  const account = useSelector(state => state.app.deletedAccount);
  const dispatch = useDispatch();
  const toast = useToast();
  const [password, setPassword] = useState(route.params?.password ?? '');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const email = account?.email;
  const approved = Boolean(account?.recoverAt);

  const changePassword = useCallback(value => {
    setPassword(value);
    setError('');
  }, []);

  const toLogin = useCallback(
    () => navigation.popTo('AuthHome', { email }),
    [navigation, email],
  );

  // Logging in proves the password before the camera opens. A deleted account gets no session.
  const start = useCallback(async () => {
    if (!password) return setError('Enter your password.');
    if (!agreed) return toast.error('Please agree to the identity check.');
    try {
      await dispatch(loginUser({ email, password })).unwrap();
      navigation.replace('Main');
    } catch (e) {
      if (e.code !== 'ACCOUNT_DELETED') toast.error(e.message);
      else if (!e.recoverAt) {
        navigation.navigate('IdentityCheck', { email, password });
      }
    }
  }, [dispatch, toast, navigation, email, password, agreed]);

  const card = account && describe(account);

  return (
    <AuthLayout
      title="Recover account"
      subtitle="You deleted this account, but it is not gone yet."
      renderEmblem={renderEmblem}
      onBack={toLogin}
      footer={
        approved ? (
          <SubmitButton title="Go to log in" onPress={toLogin} />
        ) : (
          <SubmitButton
            title="Start verification"
            icon={CAMERA}
            onPress={start}
          />
        )
      }
    >
      {!!card && (
        <View style={styles.card}>
          <Text style={styles.heading}>{card.heading}</Text>
          <Text style={styles.text}>{card.text}</Text>
          <Text style={styles.email}>{email}</Text>
        </View>
      )}
      {!approved && (
        <InputField
          label="Password"
          leftIcon={LOCK}
          secureTextEntry
          value={password}
          error={error}
          onChangeText={changePassword}
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
        />
      )}
      {!approved && (
        <Checkbox
          checked={agreed}
          onChange={setAgreed}
          label={CONSENT}
          borderColor={tone.muted}
        />
      )}
      <AuthLink title="Use another account" onPress={toLogin} />
    </AuthLayout>
  );
};

export default RecoverAccount;

const createStyles = () =>
  StyleSheet.create({
    card: {
      marginBottom: 18,
      padding: 20,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: tone.glassBorder,
      backgroundColor: tone.glass,
    },

    heading: {
      color: tone.accent,
      fontFamily: typography.bold,
      fontSize: 22,
    },

    text: {
      marginTop: 8,
      color: colors.ink,
      fontFamily: typography.regular,
      fontSize: 14,
      lineHeight: 22,
    },

    email: {
      marginTop: 10,
      color: tone.muted,
      fontFamily: typography.semiBold,
      fontSize: 13,
    },
  });

const styles = createStyles();
