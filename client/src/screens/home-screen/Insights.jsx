/**
 * @file Insights.jsx
 * @module screens/home-screen/Insights
 * @description The last 15, 30 or 90 days: charts of the user's own data, then the server's
 * analytics. A background job writes those, so a section can have nothing yet.
 */

import React, { memo, useCallback, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { request } from '../../redux/util/Request.util';
import { theme } from '../../styles/Themes';
import { words } from '../../utilities/text.utils';
import ProgressBar from '../../utilities/custom-components/progress-bar/ProgressBar.util';
import SegmentedControl from '../../utilities/custom-components/segmented-control/SegmentedControl.util';
import Skeleton from '../../utilities/custom-components/skeleton/Skeleton.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import Charts from './Charts';

const { colors, typography } = theme;

const TABS = ['15 days', '30 days', '90 days'];
const RANGES = ['biweekly', 'monthly', 'quarterly'];
const DAYS = [15, 30, 90];
const LOADING = [
  { card: [{ width: '40%' }, { height: 8 }, { height: 10 }], count: 2 },
];

const SECTIONS = [
  {
    key: 'goals',
    path: 'goal',
    title: 'Goals',
    icon: require('../../assets/navigator-icons/goals.png'),
    color: colors.primaryLight,
    read: data => ({
      percent: data.predictiveSuccessScore?.scorePercentage,
      label: 'chance of success',
      tag: data.momentumTrendAnalysis?.trajectory,
    }),
  },
  {
    key: 'habits',
    path: 'habit',
    title: 'Habits',
    icon: require('../../assets/navigator-icons/habits.png'),
    color: colors.teal,
    read: data => ({
      percent: data.globalAdherenceOverview?.macroAdherenceRate,
      label: 'adherence',
      tag: data.globalAdherenceOverview?.consistencyRating,
    }),
  },
  {
    key: 'todos',
    path: 'todo',
    title: 'Tasks',
    icon: require('../../assets/navigator-icons/tasks.png'),
    color: colors.goldInk,
    read: data => ({
      percent: data.telemetrySummary?.completionRate,
      label: 'completed',
      tag: data.telemetrySummary?.executionVelocity,
    }),
  },
  {
    key: 'journals',
    path: 'journal',
    title: 'Mood',
    icon: require('../../assets/navigator-icons/journal.png'),
    color: colors.plum,
    read: data => ({
      label: data.emotionalTrajectory?.dominantState,
      tag: data.emotionalTrajectory?.trendDirection,
    }),
  },
];

const Insight = ({ title, icon, color, read, data }) => {
  const { percent, label, tag } = data ? read(data) : {};

  return (
    <View style={styles.card}>
      <View style={styles.line}>
        <Image source={icon} style={[styles.icon, { tintColor: color }]} />
        <Text style={styles.title}>{title}</Text>
        {!!tag && <Text style={[styles.tag, { color }]}>{words(tag)}</Text>}
      </View>
      {!data && (
        <Text style={styles.text}>
          Not enough data yet. Insights appear after you use this for a while.
        </Text>
      )}
      {percent !== undefined && (
        <>
          <Text style={styles.figure}>
            {percent}% <Text style={styles.text}>{label}</Text>
          </Text>
          <ProgressBar progress={percent / 100} color={color} />
        </>
      )}
      {percent === undefined && !!label && (
        <Text style={styles.figure}>{words(label)}</Text>
      )}
      {!!data?.overallInsight && (
        <Text style={styles.text}>{data.overallInsight}</Text>
      )}
    </View>
  );
};

const Insights = () => {
  const toast = useToast();
  const [tab, setTab] = useState(0);
  const [result, setResult] = useState({});
  const range = RANGES[tab];

  useFocusEffect(
    useCallback(() => {
      let current = true;
      Promise.all(
        SECTIONS.map(section =>
          request(`/analytic/get-${section.path}-analytic?range=${range}`),
        ),
      )
        .then(replies => {
          const data = replies.map((reply, i) => reply.data?.[SECTIONS[i].key]);
          if (current) setResult({ range, data });
        })
        .catch(error => {
          if (!current) return;
          setResult({ range, data: [] });
          toast.error(error.message);
        });
      return () => {
        current = false;
      };
    }, [range, toast]),
  );

  return (
    <View style={styles.section}>
      <Text style={styles.heading}>Insights</Text>
      <SegmentedControl
        options={TABS}
        index={tab}
        onChange={setTab}
        height={44}
        padding={4}
      />
      <Charts days={DAYS[tab]} />
      {result.range === range ? (
        SECTIONS.map(({ key, ...section }, i) => (
          <Insight key={key} {...section} data={result.data[i]} />
        ))
      ) : (
        <Skeleton layout={LOADING} />
      )}
    </View>
  );
};

export default memo(Insights);

const createStyles = () =>
  StyleSheet.create({
    section: {
      gap: 12,
    },

    heading: {
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 18,
    },

    card: {
      padding: 18,
      borderRadius: 22,
      gap: 8,
      backgroundColor: colors.white,
    },

    line: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },

    icon: {
      width: 18,
      height: 18,
    },

    title: {
      flex: 1,
      color: colors.ink,
      fontFamily: typography.semiBold,
      fontSize: 15,
    },

    tag: {
      fontFamily: typography.medium,
      fontSize: 12,
    },

    figure: {
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 22,
    },

    text: {
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 12,
      lineHeight: 18,
    },
  });

const styles = createStyles();
