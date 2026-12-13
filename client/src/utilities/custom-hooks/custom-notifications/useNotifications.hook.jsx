/**
 * @file useNotifications.hook.jsx
 * @module utilities/custom-hooks/custom-notifications/useNotifications
 * @description The server's reminders. It pushes to a topic named after the user's id, so signing
 * in subscribes the device and signing out unsubscribes it. Android shows a push itself while the
 * app is closed; while it is open we show a toast and play the channel's tune. Both hooks do
 * nothing in a build without Firebase config.
 */

import { useEffect } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';
import { getApps } from '@react-native-firebase/app';
import {
  getInitialNotification,
  getMessaging,
  onMessage,
  onNotificationOpenedApp,
  requestPermission,
  subscribeToTopic,
  unsubscribeFromTopic,
} from '@react-native-firebase/messaging';
import { useDispatch, useSelector } from 'react-redux';
import NativeSoundPlayer from '../../../native-modules/NativeSoundPlayer';
import { selectUser } from '../../../redux/slices/Auth.slice';
import { loadNotifications } from '../../../redux/slices/Notification.slice';
import { openNotification } from '../../../screens/notification-screens/notification.utils';
import { useToast } from '../../custom-components/toast/Toast.util';

const configured = () => getApps().length > 0;

const tuneFor = (channel = '') =>
  channel === 'goal_reminders'
    ? 'goal_chime'
    : channel.replace('habit_reminders_', '');

// Android asks from version 13 on; older versions allow notifications from the start.
const askPermission = messaging => {
  if (Platform.OS !== 'android') return requestPermission(messaging);
  if (Platform.Version < 33) return null;
  return PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
  );
};

/** Subscribes the signed-in user and announces pushes that arrive while the app is open. */
export const useReminders = () => {
  const userId = useSelector(state => selectUser(state)?.userId);
  const toast = useToast();
  const dispatch = useDispatch();

  // Pushes that arrived while the app was away are already on the server.
  useEffect(() => {
    if (!userId) return undefined;
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') dispatch(loadNotifications());
    });
    return () => listener.remove();
  }, [userId, dispatch]);

  useEffect(() => {
    if (!userId || !configured()) return undefined;
    const messaging = getMessaging();
    const warn = error => console.warn('[reminders]', error.message);
    subscribeToTopic(messaging, userId).catch(warn);
    Promise.resolve(askPermission(messaging)).catch(warn);
    const stop = onMessage(messaging, ({ notification, data }) => {
      if (!notification) return;
      NativeSoundPlayer?.play(tuneFor(data?.androidChannelId));
      toast.success(`${notification.title}\n${notification.body}`);
      dispatch(loadNotifications());
    });
    return () => {
      stop();
      unsubscribeFromTopic(messaging, userId).catch(warn);
    };
  }, [userId, toast, dispatch]);
};

/** Opens what a tapped reminder is about. `navigation` is the signed-in screen's. */
export const useReminderTaps = navigation => {
  const dispatch = useDispatch();

  useEffect(() => {
    if (!configured()) return undefined;
    const messaging = getMessaging();
    const open = message =>
      openNotification(message?.data, { navigation, dispatch });
    getInitialNotification(messaging).then(open);
    return onNotificationOpenedApp(messaging, open);
  }, [navigation, dispatch]);
};
