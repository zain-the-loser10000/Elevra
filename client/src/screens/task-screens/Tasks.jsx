/**
 * @file Tasks.jsx
 * @module screens/task-screens/Tasks
 * @description The Tasks tab: your own daily tasks, or the steps of your goals, for one day.
 * Ticking off the last open step of a goal completes the goal, and that calls for a celebration.
 */

import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { loadGoals } from '../../redux/slices/Goal.slice';
import {
  addTodo,
  goalDone,
  loadTodos,
  removeTodo,
  toggleTodo,
} from '../../redux/slices/Todo.slice';
import { theme } from '../../styles/Themes';
import { useCelebrate } from '../../utilities/custom-components/celebration/Celebration.util';
import {
  fromDay,
  toDay,
} from '../../utilities/custom-components/date-strip/date.utils';
import DateStrip from '../../utilities/custom-components/date-strip/DateStrip.util';
import GradientButton from '../../utilities/custom-components/gradient-button/GradientButton.util';
import InputField from '../../utilities/custom-components/input-field/InputField.util';
import CustomModal from '../../utilities/custom-components/modal/Modal.util';
import ProgressBar from '../../utilities/custom-components/progress-bar/ProgressBar.util';
import SegmentedControl from '../../utilities/custom-components/segmented-control/SegmentedControl.util';
import Skeleton from '../../utilities/custom-components/skeleton/Skeleton.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import TodoRow from './TodoRow';
import { daysLate } from './todo.utils';

const { colors, typography } = theme;

const TABS = ['Daily Tasks', 'Goal Tasks'];
const TYPES = ['DAILY', 'GOAL'];
const SEND = require('../../assets/icons/send.png');
const REFRESH = require('../../assets/icons/refresh.png');
const TRASH = require('../../assets/icons/trash.png');
const LOADING = [
  { card: [{ row: [{ circle: 24 }, { flex: 1, height: 12 }] }], count: 4 },
];

const dayOf = todo => todo.targetDate.slice(0, 10);

const Tasks = () => {
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const store = useStore();
  const toast = useToast();
  const celebrate = useCelebrate();
  const status = useSelector(state => state.todo.status);
  const list = useSelector(state => state.todo.list);
  const goals = useSelector(state => state.goal.list);
  const [today, setToday] = useState(() => toDay(new Date()));
  const [selected, setSelected] = useState(today);
  const [tab, setTab] = useState(0);
  const [draft, setDraft] = useState('');
  const [adding, setAdding] = useState(false);
  const [doomed, setDoomed] = useState(null);

  // Goals give each step its goal's name.
  const load = useCallback(async () => {
    try {
      await Promise.all([
        dispatch(loadTodos()).unwrap(),
        dispatch(loadGoals()).unwrap(),
      ]);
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

  const type = TYPES[tab];
  const items = useMemo(
    () =>
      list.filter(todo => todo.todoType === type && dayOf(todo) === selected),
    [list, type, selected],
  );
  const marked = useMemo(
    () => new Set(list.filter(todo => todo.todoType === type).map(dayOf)),
    [list, type],
  );
  const isMarked = useCallback(day => marked.has(day), [marked]);
  const goalTitles = useMemo(
    () => Object.fromEntries(goals.map(goal => [goal._id, goal.title])),
    [goals],
  );

  const toggle = useCallback(
    async (todo, isCompleted) => {
      try {
        await dispatch(toggleTodo({ id: todo._id, isCompleted })).unwrap();
        const state = store.getState();
        if (!isCompleted || !todo.goalId) return;
        if (!goalDone(state.todo.list, todo.goalId)) return;
        const goal = state.goal.list.find(item => item._id === todo.goalId);
        celebrate(
          goal
            ? `Every step of “${goal.title}” is done.`
            : 'Every step of your goal is done.',
        );
      } catch (error) {
        toast.error(error.message);
      }
    },
    [dispatch, store, toast, celebrate],
  );

  const add = async () => {
    const title = draft.trim();
    if (!title || adding) return;
    setAdding(true);
    try {
      await dispatch(
        addTodo({ title, targetDate: selected, todoType: 'DAILY' }),
      ).unwrap();
      setDraft('');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setAdding(false);
    }
  };

  const remove = async () => {
    try {
      const { message } = await dispatch(removeTodo(doomed._id)).unwrap();
      toast.success(message);
    } catch (error) {
      toast.error(error.message);
    }
    setDoomed(null);
  };

  const renderTodo = useCallback(
    ({ item }) => (
      <TodoRow
        todo={item}
        goal={goalTitles[item.goalId]}
        late={daysLate(item, today)}
        onToggle={toggle}
        onDelete={item.todoType === 'DAILY' ? setDoomed : undefined}
      />
    ),
    [goalTitles, today, toggle],
  );

  const done = items.filter(todo => todo.isCompleted).length;
  const outstanding = items.filter(todo => daysLate(todo, today)).length;
  const canAdd = type === 'DAILY' && selected >= today;

  let empty = 'No tasks on this day.';
  if (type === 'GOAL') {
    empty = goals.length
      ? 'No goal steps on this day.'
      : 'Create a goal and its steps show up here, each on its day.';
  } else if (canAdd) {
    empty = 'Nothing planned yet. Add a task below.';
  }

  let body = <Skeleton layout={LOADING} style={styles.padded} />;
  if (status === 'ready') {
    body = (
      <FlatList
        data={items}
        keyExtractor={todo => todo._id}
        renderItem={renderTodo}
        ListHeaderComponent={
          items.length > 0 && (
            <View style={styles.summary}>
              <Text style={styles.count}>
                {done} of {items.length} done
                {outstanding > 0 && (
                  <Text style={styles.outstanding}>
                    {' '}
                    · {outstanding} outstanding
                  </Text>
                )}
              </Text>
              <ProgressBar
                progress={done / items.length}
                color={colors.goldInk}
                trackColor={colors.white}
              />
            </View>
          )
        }
        ListEmptyComponent={<Text style={styles.empty}>{empty}</Text>}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />
    );
  } else if (status === 'error') {
    body = (
      <View style={styles.padded}>
        <GradientButton
          title="Try again"
          icon={REFRESH}
          height={48}
          onPress={load}
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={[styles.screen, { paddingTop: insets.top + 12 }]}
    >
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <Text style={styles.title}>Tasks</Text>
        <Text style={styles.subtitle}>
          {selected === today ? 'Today' : fromDay(selected).toDateString()}
        </Text>
        <SegmentedControl
          options={TABS}
          index={tab}
          onChange={setTab}
          height={44}
          padding={4}
          style={styles.tabs}
        />
      </View>
      <View>
        <DateStrip
          today={today}
          history={30}
          future={90}
          selected={selected}
          onSelect={setSelected}
          isMarked={isMarked}
          accent={colors.goldInk}
        />
      </View>
      <View style={styles.body}>{body}</View>
      {canAdd && status === 'ready' && (
        <View style={styles.footer}>
          <InputField
            label="Add a task"
            value={draft}
            onChangeText={setDraft}
            maxLength={280}
            rightIcon={SEND}
            rightIconLabel="Add task"
            onRightIconPress={add}
            returnKeyType="done"
            onSubmitEditing={add}
          />
        </View>
      )}
      <CustomModal
        visible={!!doomed}
        icon={TRASH}
        iconColor={colors.error}
        title="Delete this task?"
        message="It is removed from your list."
        onClose={() => setDoomed(null)}
        confirmText="Delete"
        onConfirm={remove}
        cancelText="Cancel"
      />
    </KeyboardAvoidingView>
  );
};

export default Tasks;

const createStyles = () =>
  StyleSheet.create({
    screen: {
      flex: 1,
    },

    header: {
      paddingHorizontal: 20,
      paddingBottom: 12,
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

    tabs: {
      marginTop: 12,
    },

    body: {
      flex: 1,
      marginTop: 12,
    },

    padded: {
      paddingHorizontal: 20,
    },

    list: {
      paddingHorizontal: 20,
      paddingBottom: 20,
      gap: 10,
    },

    summary: {
      gap: 6,
      marginBottom: 2,
    },

    count: {
      color: colors.ink,
      fontFamily: typography.semiBold,
      fontSize: 13,
    },

    outstanding: {
      color: colors.error,
    },

    empty: {
      marginTop: 32,
      textAlign: 'center',
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 13,
    },

    footer: {
      paddingHorizontal: 20,
      paddingVertical: 8,
    },
  });

const styles = createStyles();
