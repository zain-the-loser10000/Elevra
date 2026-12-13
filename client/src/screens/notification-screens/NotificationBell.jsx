/**
 * @file NotificationBell.jsx
 * @module screens/notification-screens/NotificationBell
 * @description The bell with its unread count, and the drawer it opens.
 */

import React, { useCallback, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { loadNotifications } from '../../redux/slices/Notification.slice';
import { theme } from '../../styles/Themes';
import NotificationDrawer from './NotificationDrawer';

const { colors, typography } = theme;

const BELL = require('../../assets/icons/bell.png');

const NotificationBell = ({ navigation }) => {
  const dispatch = useDispatch();
  const unread = useSelector(state => state.notification.unread);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <TouchableOpacity
        style={styles.button}
        onPress={() => {
          dispatch(loadNotifications());
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={`Notifications, ${unread} unread`}
      >
        <Image source={BELL} style={styles.icon} />
        {unread > 0 && (
          <View style={styles.badge}>
            <Text style={styles.count}>{unread > 9 ? '9+' : unread}</Text>
          </View>
        )}
      </TouchableOpacity>
      {open && <NotificationDrawer navigation={navigation} onClose={close} />}
    </>
  );
};

export default NotificationBell;

const createStyles = () =>
  StyleSheet.create({
    button: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.white,
    },

    icon: {
      width: 22,
      height: 22,
      tintColor: colors.ink,
    },

    badge: {
      position: 'absolute',
      top: 2,
      right: 0,
      minWidth: 18,
      height: 18,
      paddingHorizontal: 4,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.error,
    },

    count: {
      color: colors.white,
      fontFamily: typography.semiBold,
      fontSize: 10,
    },
  });

const styles = createStyles();
