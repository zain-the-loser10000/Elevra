/**
 * @file Habits.jsx
 * @module screens/habit-screens/Habits
 * @description The Habits tab: the habits of one day with their ticks, or all of them, and the
 * way into a new one.
 */

import React, { memo, useCallback, useState } from 'react';
import {
  FlatList,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { loadHabits } from '../../redux/slices/Habit.slice';
import { theme } from '../../styles/Themes';
import {
  fromDay,
  toDay,
} from '../../utilities/custom-components/date-strip/date.utils';
import DateStrip from '../../utilities/custom-components/date-strip/DateStrip.util';
import { tourTarget } from '../guide-screen/tourTargets';
import GradientButton from '../../utilities/custom-components/gradient-button/GradientButton.util';
import ProgressBar from '../../utilities/custom-components/progress-bar/ProgressBar.util';
import SegmentedControl from '../../utilities/custom-components/segmented-control/SegmentedControl.util';
import Skeleton from '../../utilities/custom-components/skeleton/Skeleton.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import { useAccess } from '../../utilities/custom-hooks/custom-access/useAccess.hook';
import { words } from '../../utilities/text.utils';
import HabitActions from './HabitActions';
import { fullDays, isDue, logOn, plannedDays } from './habit.utils';

const { colors, typography } = theme;

const TABS = ['Daily Habits', 'All Habits'];
const REFRESH = require('../../assets/icons/refresh.png');
const SPARKLE = require('../../assets/icons/sparkle.png');
const LOADING = [
  {
    card: [{ width: '35%', height: 10 }, { width: '80%' }, { height: 8 }],
    count: 3,
  },
];

const HabitCard = memo(({ habit, day, onOpen }) => (
  <View style={styles.card}>
    <TouchableOpacity
      style={styles.head}
      activeOpacity={0.7}
      onPress={() => onOpen(habit._id)}
      accessibilityRole="button"
      accessibilityLabel={habit.title}
    >
      <Text style={styles.category}>
        {words(habit.category)} · {words(habit.habitType)}
        {habit.status === 'active' ? '' : ` · ${words(habit.status)}`}
      </Text>
      <Text style={styles.name} numberOfLines={2}>
        {habit.title}
      </Text>
    </TouchableOpacity>
    {day ? (
      <HabitActions habit={habit} day={day} />
    ) : (
      <>
        <ProgressBar
          progress={fullDays(habit) / (plannedDays(habit) || 1)}
          color={colors.teal}
        />
        <Text style={styles.detail}>
          {fullDays(habit)} of {plannedDays(habit)} days done · ends{' '}
          {new Date(habit.endDate).toDateString().slice(4)}
        </Text>
      </>
    )}
  </View>
));

const Habits = ({ navigation }) => {
  const allowed = useAccess();
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const toast = useToast();
  const status = useSelector(state => state.habit.status);
  const list = useSelector(state => state.habit.list);
  const [tab, setTab] = useState(0);
  const [today, setToday] = useState(() => toDay(new Date()));
  const [selected, setSelected] = useState(today);

  const load = useCallback(async () => {
    try {
      await dispatch(loadHabits()).unwrap();
    } catch (error) {
      toast.error(error.message);
    }
  }, [dispatch, toast]);

  useFocusEffect(
    useCallback(() => {
      const now = toDay(new Date());
      if (now !== today) {
        setToday(now);
        setSelected(now);
      }
      load();
    }, [load, today]),
  );

  const open = useCallback(
    id => navigation.navigate('HabitDetail', { id }),
    [navigation],
  );
  const renderHabit = useCallback(
    ({ item }) => (
      <HabitCard habit={item} day={tab ? null : selected} onOpen={open} />
    ),
    [tab, selected, open],
  );
  // A dot means every habit of that day is done.
  const isMarked = useCallback(
    day => {
      const logs = list
        .filter(habit => isDue(habit, day) || logOn(habit, day))
        .map(habit => logOn(habit, day));
      return (
        logs.length > 0 && logs.every(log => log?.dailyScorePercentage === 100)
      );
    },
    [list],
  );

  let empty = <Skeleton layout={LOADING} />;
  if (status === 'ready') {
    empty = (
      <Text style={styles.empty}>
        {tab || !list.length
          ? 'No habits yet. Create one to start.'
          : 'No habits on this day.'}
      </Text>
    );
  } else if (status === 'error') {
    empty = (
      <GradientButton
        title="Try again"
        icon={REFRESH}
        height={48}
        onPress={load}
      />
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12 }]}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <Text style={styles.title}>Habits</Text>
        <Text style={styles.subtitle}>
          {selected === today ? 'Today' : fromDay(selected).toDateString()}
        </Text>
        <SegmentedControl
          options={TABS}
          index={tab}
          onChange={setTab}
          height={44}
          padding={4}
        />
      </View>
      {!tab && (
        <View style={styles.strip}>
          <DateStrip
            today={today}
            history={30}
            future={90}
            selected={selected}
            onSelect={setSelected}
            isMarked={isMarked}
            accent={colors.teal}
          />
        </View>
      )}
      <FlatList
        data={
          tab
            ? list
            : list.filter(
                habit => isDue(habit, selected) || logOn(habit, selected),
              )
        }
        keyExtractor={habit => habit._id}
        renderItem={renderHabit}
        ListEmptyComponent={empty}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      />
      {status === 'ready' && (
        <View
          ref={tourTarget('habits.new')}
          collapsable={false}
          style={styles.create}
        >
          <GradientButton
            title={allowed ? 'New habit' : 'Upgrade to Premium'}
            icon={SPARKLE}
            height={48}
            onPress={() =>
              navigation.navigate(allowed ? 'HabitForm' : 'Subscription')
            }
          />
        </View>
      )}
    </View>
  );
};

export default Habits;

const createStyles = () =>
  StyleSheet.create({
    screen: {
      flex: 1,
    },

    header: {
      paddingHorizontal: 20,
      gap: 6,
    },

    strip: {
      marginTop: 12,
    },

    title: {
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 24,
    },

    subtitle: {
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 13,
    },

    list: {
      padding: 20,
      gap: 12,
    },

    card: {
      padding: 18,
      borderRadius: 22,
      gap: 10,
      backgroundColor: colors.white,
    },

    head: {
      gap: 4,
    },

    category: {
      color: colors.teal,
      fontFamily: typography.medium,
      fontSize: 12,
    },

    name: {
      color: colors.ink,
      fontFamily: typography.semiBold,
      fontSize: 15,
    },

    detail: {
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 12,
    },

    empty: {
      marginTop: 40,
      textAlign: 'center',
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 13,
    },

    create: {
      marginHorizontal: 20,
      marginBottom: 12,
    },
  });

const styles = createStyles();
