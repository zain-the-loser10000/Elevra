/**
 * @file Home.jsx
 * @module screens/home-screen/Home
 * @description The Home tab: a greeting, what is due today, goal progress and the server's
 * analytics. The numbers are read again every time the tab gains focus.
 */

import React, { useCallback, useState } from 'react';
import {
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { selectUser } from '../../redux/slices/Auth.slice';
import { loadNotifications } from '../../redux/slices/Notification.slice';
import { request } from '../../redux/util/Request.util';
import { theme } from '../../styles/Themes';
import { toDay } from '../../utilities/custom-components/date-strip/date.utils';
import GradientButton from '../../utilities/custom-components/gradient-button/GradientButton.util';
import Skeleton from '../../utilities/custom-components/skeleton/Skeleton.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import GoalProgress from './GoalProgress';
import Insights from './Insights';
import { summarize } from './summary.utils';
import NotificationBell from '../notification-screens/NotificationBell';
import TodayCard from './TodayCard';
import { tourTarget } from '../guide-screen/tourTargets';

const { colors, typography } = theme;

const AVATAR = require('../../assets/placeholder/avatar.png');
const REFRESH = require('../../assets/icons/refresh.png');
const LOADING = [
  { card: [{ width: '30%' }, { height: 8 }, { height: 8 }, { height: 8 }] },
  { card: [{ width: '45%' }, { height: 8 }] },
];

const greeting = hour =>
  hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

const Home = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const toast = useToast();
  const user = useSelector(selectUser);
  const [summary, setSummary] = useState(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [goals, habits, todos, journals] = await Promise.all([
        request('/goal/get-user-goals'),
        request('/habit/get-all-habits'),
        request('/todo/get-all-todos'),
        request('/journal/get-all-journals'),
      ]);
      const lists = {
        goals: goals.allGoals,
        habits: habits.allHabits,
        todos: todos.allTodos,
        journals: journals.allJournals,
      };
      setSummary(summarize(lists, toDay(new Date())));
    } catch (error) {
      setFailed(true);
      toast.error(error.message);
    }
  }, [toast]);

  useFocusEffect(
    useCallback(() => {
      load();
      dispatch(loadNotifications());
    }, [load, dispatch]),
  );

  let body = <Skeleton layout={LOADING} />;
  if (summary) {
    body = (
      <>
        <TodayCard
          habits={summary.habits}
          tasks={summary.tasks}
          journaled={summary.journaled}
        />
        <GoalProgress goals={summary.goals} />
      </>
    );
  } else if (failed) {
    body = (
      <GradientButton
        title="Try again"
        icon={REFRESH}
        height={48}
        onPress={load}
      />
    );
  }

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}
      showsVerticalScrollIndicator={false}
    >
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.greeting}>{greeting(new Date().getHours())}</Text>
          <Text style={styles.name} numberOfLines={1}>
            {user?.fullName}
          </Text>
        </View>
        <NotificationBell navigation={navigation} />
        <TouchableOpacity
          ref={tourTarget('profile')}
          onPress={() => navigation.navigate('Profile')}
          accessibilityRole="button"
          accessibilityLabel="Profile"
        >
          <Image
            source={
              user?.profilePicture ? { uri: user.profilePicture } : AVATAR
            }
            style={styles.avatar}
          />
        </TouchableOpacity>
      </View>
      {body}
      <Insights />
    </ScrollView>
  );
};

export default Home;

const createStyles = () =>
  StyleSheet.create({
    content: {
      paddingHorizontal: 20,
      paddingBottom: 16,
      gap: 14,
    },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },

    headerText: {
      flex: 1,
    },

    greeting: {
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 13,
    },

    name: {
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 24,
    },

    avatar: {
      width: 48,
      height: 48,
      borderRadius: 24,
      borderWidth: 2,
      borderColor: colors.white,
    },
  });

const styles = createStyles();
