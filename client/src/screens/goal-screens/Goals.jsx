/**
 * @file Goals.jsx
 * @module screens/goal-screens/Goals
 * @description The Goals tab: active or completed goals, and the way into a new one.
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
import { loadGoals } from '../../redux/slices/Goal.slice';
import { theme } from '../../styles/Themes';
import { tourTarget } from '../guide-screen/tourTargets';
import GradientButton from '../../utilities/custom-components/gradient-button/GradientButton.util';
import ProgressBar from '../../utilities/custom-components/progress-bar/ProgressBar.util';
import SegmentedControl from '../../utilities/custom-components/segmented-control/SegmentedControl.util';
import Skeleton from '../../utilities/custom-components/skeleton/Skeleton.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import { useAccess } from '../../utilities/custom-hooks/custom-access/useAccess.hook';
import { words } from '../../utilities/text.utils';

const { colors, typography } = theme;

const TABS = ['In Progress', 'Achieved'];
const STATUSES = ['active', 'completed'];
const REFRESH = require('../../assets/icons/refresh.png');
const SPARKLE = require('../../assets/icons/sparkle.png');
const LOADING = [
  {
    card: [{ width: '35%', height: 10 }, { width: '80%' }, { height: 8 }],
    count: 3,
  },
];

const GoalCard = memo(({ goal, onOpen }) => {
  const total = goal.tasks.length;
  const done = goal.tasks.filter(task => task.isCompleted).length;

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.8}
      onPress={() => onOpen(goal._id)}
      accessibilityRole="button"
      accessibilityLabel={goal.title}
    >
      <Text style={styles.category}>{words(goal.category)}</Text>
      <Text style={styles.name} numberOfLines={2}>
        {goal.title}
      </Text>
      <ProgressBar
        progress={total ? done / total : 0}
        color={colors.primaryLight}
      />
      <View style={styles.line}>
        <Text style={styles.detail}>
          {done} of {total} steps done
        </Text>
        <Text style={styles.detail}>
          Ends {new Date(goal.endDate).toDateString().slice(4)}
        </Text>
      </View>
    </TouchableOpacity>
  );
});

const Goals = ({ navigation }) => {
  const allowed = useAccess();
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const toast = useToast();
  const status = useSelector(state => state.goal.status);
  const list = useSelector(state => state.goal.list);
  const [tab, setTab] = useState(0);

  const load = useCallback(async () => {
    try {
      await dispatch(loadGoals()).unwrap();
    } catch (error) {
      toast.error(error.message);
    }
  }, [dispatch, toast]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const open = useCallback(
    id => navigation.navigate('GoalDetail', { id }),
    [navigation],
  );
  const renderGoal = useCallback(
    ({ item }) => <GoalCard goal={item} onOpen={open} />,
    [open],
  );

  let empty = <Skeleton layout={LOADING} />;
  if (status === 'ready') {
    empty = (
      <Text style={styles.empty}>
        {tab
          ? 'Goals you finish appear here.'
          : 'No active goals. Create one and we will plan the steps for you.'}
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
        <Text style={styles.title}>Goals</Text>
        <SegmentedControl
          options={TABS}
          index={tab}
          onChange={setTab}
          height={44}
          padding={4}
        />
      </View>
      <FlatList
        data={list.filter(goal => goal.status === STATUSES[tab])}
        keyExtractor={goal => goal._id}
        renderItem={renderGoal}
        ListEmptyComponent={empty}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      />
      {status === 'ready' && (
        <View
          ref={tourTarget('goals.new')}
          collapsable={false}
          style={styles.create}
        >
          <GradientButton
            title={allowed ? 'New goal' : 'Upgrade to Premium'}
            icon={SPARKLE}
            height={48}
            onPress={() =>
              navigation.navigate(allowed ? 'CreateGoal' : 'Subscription')
            }
          />
        </View>
      )}
    </View>
  );
};

export default Goals;

const createStyles = () =>
  StyleSheet.create({
    screen: {
      flex: 1,
    },

    header: {
      paddingHorizontal: 20,
      gap: 12,
    },

    title: {
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 24,
    },

    list: {
      padding: 20,
      gap: 12,
    },

    card: {
      padding: 18,
      borderRadius: 22,
      gap: 8,
      backgroundColor: colors.white,
    },

    category: {
      color: colors.primaryLight,
      fontFamily: typography.medium,
      fontSize: 12,
    },

    name: {
      color: colors.ink,
      fontFamily: typography.semiBold,
      fontSize: 15,
    },

    line: {
      flexDirection: 'row',
      justifyContent: 'space-between',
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
