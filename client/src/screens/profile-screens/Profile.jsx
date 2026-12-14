/**
 * @file Profile.jsx
 * @module screens/profile-screens/Profile
 * @description The Profile tab: who is signed in, and a row for each account screen.
 */

import React, { memo, useCallback, useState } from 'react';
import {
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { openGuide } from '../../redux/slices/App.slice';
import { logoutUser, selectUser } from '../../redux/slices/Auth.slice';
import { theme } from '../../styles/Themes';
import CustomModal from '../../utilities/custom-components/modal/Modal.util';

const { colors, typography } = theme;

const AVATAR = require('../../assets/placeholder/avatar.png');
const CHEVRON = require('../../assets/icons/chevron-right.png');
const LOGOUT = require('../../assets/icons/log-out.png');
const PLANS = {
  free_trial: 'Free trial',
  monthly: 'Monthly plan',
  yearly: 'Yearly plan',
};
const ACCOUNT = [
  {
    id: 'EditProfile',
    label: 'Edit profile',
    icon: require('../../assets/icons/user.png'),
    color: colors.plum,
  },
  {
    id: 'ChangePassword',
    label: 'Change password',
    icon: require('../../assets/icons/lock.png'),
    color: colors.teal,
  },
  {
    id: 'VerifyEmail',
    label: 'Verify email',
    icon: require('../../assets/icons/email.png'),
    color: colors.coral,
  },
  {
    id: 'Subscription',
    label: 'Subscription',
    icon: require('../../assets/icons/sparkle.png'),
    color: colors.goldInk,
  },
  {
    id: 'Guide',
    label: 'How to use Elevra',
    icon: require('../../assets/icons/flag.png'),
    color: colors.primaryLight,
  },
];
const EXIT = [
  {
    id: 'LogOut',
    label: 'Log out',
    icon: LOGOUT,
    color: colors.textMuted,
  },
  {
    id: 'DeleteAccount',
    label: 'Delete account',
    icon: require('../../assets/icons/trash.png'),
    color: colors.error,
  },
];

const Row = memo(({ id, label, icon, color, onPress }) => (
  <TouchableOpacity
    style={styles.row}
    activeOpacity={0.6}
    onPress={() => onPress(id)}
    accessibilityRole="button"
    accessibilityLabel={label}
  >
    <View style={styles.iconBox}>
      <Image source={icon} style={[styles.icon, { tintColor: color }]} />
    </View>
    <Text style={styles.rowLabel}>{label}</Text>
    <Image source={CHEVRON} style={styles.chevron} />
  </TouchableOpacity>
));

const Profile = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const user = useSelector(selectUser);

  const [leaving, setLeaving] = useState(false);

  const open = useCallback(
    id => {
      if (id === 'LogOut') setLeaving(true);
      else if (id === 'Guide') dispatch(openGuide(user.email));
      else navigation.navigate(id);
    },
    [dispatch, navigation, user?.email],
  );
  const stay = useCallback(() => setLeaving(false), []);
  const logOut = useCallback(async () => {
    await dispatch(logoutUser());
    navigation.getParent().reset({ index: 0, routes: [{ name: 'Auth' }] });
  }, [dispatch, navigation]);

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
      showsVerticalScrollIndicator={false}
    >
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <Image
          source={user?.profilePicture ? { uri: user.profilePicture } : AVATAR}
          style={styles.avatar}
        />
        <Text style={styles.name}>{user?.fullName}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        <View style={styles.chips}>
          <Text style={styles.chip}>{PLANS[user?.subscriptionPlan]}</Text>
          <Text style={styles.chip}>
            {user?.isEmailVerified ? 'Verified' : 'Email not verified'}
          </Text>
        </View>
      </View>

      {[ACCOUNT, EXIT].map(group => (
        <View key={group[0].id} style={styles.card}>
          {group.map(row => (
            <Row key={row.id} {...row} onPress={open} />
          ))}
        </View>
      ))}

      <CustomModal
        visible={leaving}
        onClose={stay}
        icon={LOGOUT}
        title="Log out?"
        message="You can log back in any time."
        confirmText="Log out"
        onConfirm={logOut}
        confirmProps={{ icon: LOGOUT }}
        cancelText="Stay signed in"
      />
    </ScrollView>
  );
};

export default Profile;

const createStyles = () =>
  StyleSheet.create({
    content: {
      paddingHorizontal: 20,
      paddingBottom: 16,
      gap: 14,
    },

    header: {
      alignItems: 'center',
    },

    avatar: {
      width: 116,
      height: 116,
      borderRadius: 58,
      borderWidth: 4,
      borderColor: colors.white,
    },

    name: {
      marginTop: 10,
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 20,
    },

    email: {
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 13,
    },

    chips: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 10,
    },

    chip: {
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderRadius: 999,
      overflow: 'hidden',
      backgroundColor: colors.white,
      color: colors.goldInk,
      fontFamily: typography.medium,
      fontSize: 12,
    },

    card: {
      paddingHorizontal: 14,
      paddingVertical: 4,
      borderRadius: 22,
      backgroundColor: colors.white,
    },

    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingVertical: 10,
    },

    iconBox: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceAlt,
    },

    icon: {
      width: 18,
      height: 18,
    },

    rowLabel: {
      flex: 1,
      color: colors.ink,
      fontFamily: typography.medium,
      fontSize: 14,
    },

    chevron: {
      width: 14,
      height: 14,
      tintColor: colors.textFaint,
    },
  });

const styles = createStyles();
