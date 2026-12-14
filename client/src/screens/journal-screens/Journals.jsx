/**
 * @file Journals.jsx
 * @module screens/journal-screens/Journals
 * @description The Journal tab: daily journal or weekly review, for today or a past day.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { entryKey, loadJournals } from '../../redux/slices/Journal.slice';
import { theme } from '../../styles/Themes';
import { tourTarget } from '../guide-screen/tourTargets';
import GradientButton from '../../utilities/custom-components/gradient-button/GradientButton.util';
import {
  addDays,
  fromDay,
  toDay,
  weekStart,
} from '../../utilities/custom-components/date-strip/date.utils';
import DateStrip from '../../utilities/custom-components/date-strip/DateStrip.util';
import SegmentedControl from '../../utilities/custom-components/segmented-control/SegmentedControl.util';
import Skeleton from '../../utilities/custom-components/skeleton/Skeleton.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import JournalForm from './JournalForm';
import SavedEntry from './SavedEntry';

const { colors, typography } = theme;

const TABS = ['Daily', 'Weekly'];
const TYPES = ['DAILY', 'WEEKLY'];
const REFRESH = require('../../assets/icons/refresh.png');
const LOADING = [
  {
    card: [
      { width: '45%' },
      { width: '90%', height: 10 },
      { width: '65%', height: 10 },
    ],
    count: 3,
  },
  { height: 48, radius: 24 },
];

const short = day => fromDay(day).toDateString().slice(4, 10);

const Journals = () => {
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const toast = useToast();
  const status = useSelector(state => state.journal.status);
  const [today] = useState(() => toDay(new Date()));
  const [selected, setSelected] = useState(today);
  const [tab, setTab] = useState(0);
  // Unsaved text per entry. A Map that is only mutated, so typing never re-renders this screen.
  const [drafts] = useState(() => new Map());

  const load = useCallback(async () => {
    try {
      await dispatch(loadJournals()).unwrap();
    } catch (error) {
      toast.error(error.message);
    }
  }, [dispatch, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const type = TYPES[tab];
  const day = type === 'WEEKLY' ? weekStart(selected) : selected;
  const id = entryKey(type, day);

  // A weekly review is stored on its Sunday, so in that tab only Sundays get a dot.
  const entries = useSelector(state => state.journal.entries);
  const categories = useSelector(state => state.journal.categories);
  const isMarked = useCallback(
    date => entryKey(type, date) in entries,
    [type, entries],
  );

  let body = <Skeleton layout={LOADING} style={styles.skeleton} />;
  if (status === 'ready') {
    const fields = categories[type];
    body = entries[id] ? (
      <SavedEntry entry={entries[id]} fields={fields} />
    ) : (
      <JournalForm
        key={id}
        id={id}
        type={type}
        day={day}
        fields={fields}
        limit={categories.limit}
        drafts={drafts}
      />
    );
  } else if (status === 'error') {
    body = (
      <View style={styles.retry}>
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
        <Text style={styles.title}>Journal</Text>
        <Text style={styles.subtitle}>
          {type === 'WEEKLY'
            ? `Week of ${short(day)} to ${short(addDays(day, 6))}`
            : fromDay(day).toDateString()}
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
      <View ref={tourTarget('journal.days')} collapsable={false}>
        <DateStrip
          today={today}
          selected={selected}
          onSelect={setSelected}
          isMarked={isMarked}
        />
      </View>
      <View style={styles.body}>{body}</View>
    </KeyboardAvoidingView>
  );
};

export default Journals;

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

    skeleton: {
      paddingHorizontal: 20,
    },

    retry: {
      paddingHorizontal: 20,
      marginTop: 24,
    },
  });

const styles = createStyles();
