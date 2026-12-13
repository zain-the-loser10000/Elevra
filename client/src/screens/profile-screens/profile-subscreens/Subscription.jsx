/**
 * @file Subscription.jsx
 * @module screens/profile-screens/profile-subscreens/Subscription
 * @description The current plan from the server. On Android, buying and managing go through
 * Google Play; elsewhere through Polar's pages in the browser. The status is read again when the
 * app comes back.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, StyleSheet, Text, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { selectUser, validateSession } from '../../../redux/slices/Auth.slice';
import { request } from '../../../redux/util/Request.util';
import { theme } from '../../../styles/Themes';
import GradientButton from '../../../utilities/custom-components/gradient-button/GradientButton.util';
import Skeleton from '../../../utilities/custom-components/skeleton/Skeleton.util';
import { useToast } from '../../../utilities/custom-components/toast/Toast.util';
import SubscreenLayout from './SubscreenLayout';
import { PLAY, usePlayBilling } from './usePlayBilling';

const { colors, typography } = theme;

const PLANS = {
  free_trial: 'Free trial',
  monthly: 'Monthly',
  yearly: 'Yearly',
};
const SPARKLE = require('../../../assets/icons/sparkle.png');
const LOADING = [
  {
    card: [{ width: '45%', height: 22 }, { width: '55%' }, { width: '70%' }],
  },
];

const PLAY_SUBSCRIPTIONS =
  'https://play.google.com/store/account/subscriptions?package=com.elevra.app';

const day = date => new Date(date).toDateString();

const Subscription = ({ navigation }) => {
  const toast = useToast();
  const dispatch = useDispatch();
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try {
      const { subscription } = await request('/subscription/status');
      setPlan(subscription);
      dispatch(validateSession()); // the rest of the app reads the plan from here
    } catch (error) {
      toast.error(error.message);
    }
  }, [dispatch, toast]);

  useEffect(() => {
    load();
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') load();
    });
    return () => listener.remove();
  }, [load]);

  // `key` is the button that shows the loader.
  const openPage = useCallback(
    async (key, path, body) => {
      setBusy(key);
      try {
        const data = await request(path, 'POST', body);
        await Linking.openURL(data.checkoutUrl ?? data.portalUrl);
      } catch (error) {
        toast.error(error.message);
      }
      setBusy(null);
    },
    [toast],
  );

  const userId = useSelector(selectUser)?.userId;
  const play = usePlayBilling(userId, load);

  const paid = plan && plan.plan !== 'free_trial' && plan.isPremium;
  // Until the plans exist in Play Console, debug builds buy through Polar instead.
  const buy = key =>
    PLAY && (play.priceOf(key) || !__DEV__)
      ? play.buy(key)
      : openPage(key, '/subscription/create-subscription-checkout', {
          plan: key,
        });
  const manage = () =>
    plan.store === 'google'
      ? Linking.openURL(PLAY_SUBSCRIPTIONS)
      : openPage('portal', '/subscription/customer-portal');
  const title = (key, name) =>
    play.priceOf(key) ? `${name} · ${play.priceOf(key)}` : name;

  return (
    <SubscreenLayout
      title="Subscription"
      onBack={navigation.goBack}
      footer={
        plan &&
        (paid ? (
          <GradientButton
            title="Manage subscription"
            icon={SPARKLE}
            height={48}
            loading={busy === 'portal'}
            onPress={manage}
          />
        ) : (
          <>
            <GradientButton
              title={title('yearly', 'Get yearly')}
              icon={SPARKLE}
              height={48}
              loading={busy === 'yearly' || play.buying === 'yearly'}
              onPress={() => buy('yearly')}
            />
            <GradientButton
              title={title('monthly', 'Get monthly')}
              icon={SPARKLE}
              height={48}
              loading={busy === 'monthly' || play.buying === 'monthly'}
              onPress={() => buy('monthly')}
            />
          </>
        ))
      }
    >
      {plan ? (
        <View style={styles.card}>
          <Text style={styles.plan}>{PLANS[plan.plan]}</Text>
          <Text style={styles.text}>Status: {plan.status}</Text>
          {plan.plan === 'free_trial' && plan.trialExpiresAt && (
            <Text style={styles.text}>
              Trial ends {day(plan.trialExpiresAt)}
            </Text>
          )}
          {paid && plan.currentPeriodEnd && (
            <Text style={styles.text}>
              {plan.cancelAtPeriodEnd ? 'Ends' : 'Renews'}{' '}
              {day(plan.currentPeriodEnd)}
            </Text>
          )}
        </View>
      ) : (
        <Skeleton layout={LOADING} />
      )}
    </SubscreenLayout>
  );
};

export default Subscription;

const createStyles = () =>
  StyleSheet.create({
    card: {
      padding: 20,
      borderRadius: 22,
      backgroundColor: colors.white,
    },

    plan: {
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 22,
    },

    text: {
      marginTop: 6,
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 14,
    },
  });

const styles = createStyles();
