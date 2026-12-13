/**
 * @file NotificationDrawer.jsx
 * @module screens/notification-screens/NotificationDrawer
 * @description Slides in from the right. Closes by the backdrop, back or a swipe to the right;
 * closing marks everything as read. With "reduce motion" on it appears in place.
 */

import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  PanResponder,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  TouchableOpacity,
  useAnimatedValue,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import {
  loadNotifications,
  readAll,
} from '../../redux/slices/Notification.slice';
import { theme } from '../../styles/Themes';
import { useReduceMotion } from '../../utilities/custom-hooks/custom-reduce-motion/useReduceMotion.hook';
import { age, openNotification, sectionsOf } from './notification.utils';

const { colors, typography } = theme;

const BACK = require('../../assets/icons/back.png');
const SPARKLE = require('../../assets/icons/sparkle.png');
const GOALS = require('../../assets/navigator-icons/goals.png');
const HABITS = require('../../assets/navigator-icons/habits.png');

const lookOf = ({ goalId, habitId }) => {
  if (goalId) return [GOALS, colors.primaryLight];
  if (habitId) return [HABITS, colors.teal];
  return [SPARKLE, colors.goldInk];
};

const Row = memo(({ item, onOpen }) => {
  const [icon, tint] = lookOf(item);

  return (
    <TouchableOpacity
      style={[styles.row, !item.isRead && styles.unread]}
      activeOpacity={0.7}
      onPress={() => onOpen(item)}
      accessibilityRole="button"
    >
      <View style={[styles.chip, { backgroundColor: tint }]}>
        <Image source={icon} style={styles.chipIcon} />
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.text} numberOfLines={2}>
          {item.body}
        </Text>
        <Text style={styles.age}>{age(item.createdAt)}</Text>
      </View>
      {!item.isRead && <View style={styles.dot} />}
    </TouchableOpacity>
  );
});

const NotificationDrawer = ({ navigation, onClose }) => {
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const still = useReduceMotion();
  const width = Math.min(useWindowDimensions().width * 0.88, 420);
  const { list, unread, status } = useSelector(state => state.notification);
  const sections = useMemo(() => sectionsOf(list), [list]);
  const shown = useAnimatedValue(0);
  const drag = useAnimatedValue(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    Animated.timing(shown, {
      toValue: 1,
      duration: still ? 0 : 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [shown, still]);

  const close = useCallback(
    then => {
      if (unread) dispatch(readAll());
      Animated.timing(shown, {
        toValue: 0,
        duration: still ? 0 : 240,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        onClose();
        then?.();
      });
    },
    [shown, still, unread, dispatch, onClose],
  );

  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
          dx > 12 && dx > Math.abs(dy) * 2,
        onPanResponderMove: (_, { dx }) => drag.setValue(Math.max(0, dx)),
        onPanResponderRelease: (_, { dx, vx }) => {
          if (dx > width / 3 || vx > 0.6) close();
          else {
            Animated.spring(drag, {
              toValue: 0,
              useNativeDriver: true,
            }).start();
          }
        },
        onPanResponderTerminate: () => drag.setValue(0),
      }),
    [drag, width, close],
  );

  const open = useCallback(
    item => close(() => openNotification(item, { navigation, dispatch })),
    [close, navigation, dispatch],
  );
  const renderRow = useCallback(
    ({ item }) => <Row item={item} onOpen={open} />,
    [open],
  );

  const refresh = async () => {
    setRefreshing(true);
    await dispatch(loadNotifications());
    setRefreshing(false);
  };

  let empty = 'Loading…';
  if (status === 'ready') empty = 'Your reminders will show up here.';
  else if (status === 'error') empty = 'Could not load. Pull down to retry.';

  return (
    <Modal
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={() => close()}
    >
      <Animated.View style={[styles.backdrop, { opacity: shown }]}>
        <Pressable
          style={styles.fill}
          onPress={() => close()}
          accessibilityRole="button"
          accessibilityLabel="Close notifications"
        />
      </Animated.View>
      <Animated.View
        {...swipe.panHandlers}
        style={[
          styles.panel,
          {
            width,
            paddingTop: insets.top + 12,
            transform: [
              {
                translateX: Animated.add(
                  shown.interpolate({
                    inputRange: [0, 1],
                    outputRange: [width, 0],
                  }),
                  drag,
                ),
              },
            ],
          },
        ]}
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.back}
            onPress={() => close()}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Image source={BACK} style={styles.backIcon} />
          </TouchableOpacity>
          <Text style={styles.heading}>Notifications</Text>
        </View>
        <SectionList
          sections={sections}
          keyExtractor={item => item._id}
          renderItem={renderRow}
          renderSectionHeader={({ section }) => (
            <Text style={styles.section}>{section.title}</Text>
          )}
          stickySectionHeadersEnabled={false}
          ListEmptyComponent={<Text style={styles.empty}>{empty}</Text>}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} />
          }
          contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
          showsVerticalScrollIndicator={false}
        />
      </Animated.View>
    </Modal>
  );
};

export default NotificationDrawer;

const createStyles = () =>
  StyleSheet.create({
    backdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: 'rgba(10, 38, 25, 0.45)',
    },

    fill: {
      flex: 1,
    },

    panel: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      right: 0,
      borderTopLeftRadius: 28,
      borderBottomLeftRadius: 28,
      backgroundColor: colors.background,
    },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 16,
      paddingBottom: 8,
    },

    back: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.white,
    },

    backIcon: {
      width: 18,
      height: 18,
      tintColor: colors.ink,
    },

    heading: {
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 22,
    },

    section: {
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 6,
      color: colors.ink,
      fontFamily: typography.semiBold,
      fontSize: 15,
    },

    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 10,
    },

    unread: {
      backgroundColor: colors.white,
    },

    chip: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },

    chipIcon: {
      width: 22,
      height: 22,
      tintColor: colors.white,
    },

    body: {
      flex: 1,
    },

    title: {
      color: colors.ink,
      fontFamily: typography.semiBold,
      fontSize: 13,
    },

    text: {
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 12,
      lineHeight: 18,
    },

    age: {
      color: colors.textMuted,
      fontFamily: typography.medium,
      fontSize: 11,
    },

    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.primaryLight,
    },

    empty: {
      marginTop: 40,
      paddingHorizontal: 24,
      textAlign: 'center',
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 13,
    },
  });

const styles = createStyles();
