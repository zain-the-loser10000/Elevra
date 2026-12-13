/**
 * @file GoalWizard.jsx
 * @module screens/goal-screens/GoalWizard
 * @description The four goal steps, shared by New goal and Edit goal. Given `initial` answers it
 * hands `onSubmit` only the fields that changed.
 */

import React, { useCallback, useMemo, useState } from 'react';
import {
  Keyboard,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSelector } from 'react-redux';
import CONFIG from '../../redux/config/Config.config';
import { request } from '../../redux/util/Request.util';
import { theme } from '../../styles/Themes';
import Chips from '../../utilities/custom-components/chips/Chips.util';
import {
  addDays,
  toDay,
} from '../../utilities/custom-components/date-strip/date.utils';
import DateStrip from '../../utilities/custom-components/date-strip/DateStrip.util';
import GradientButton from '../../utilities/custom-components/gradient-button/GradientButton.util';
import InputField from '../../utilities/custom-components/input-field/InputField.util';
import TextArea from '../../utilities/custom-components/text-area/TextArea.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import { words } from '../../utilities/text.utils';
import SubscreenLayout from '../profile-screens/profile-subscreens/SubscreenLayout';
import {
  blankGoal,
  changesFrom,
  REMINDER_TIMES,
  toBody,
  toggle,
} from './goal.utils';
import {
  CategoryGrid,
  Guide,
  StepBar,
  StepSlide,
  useSteps,
} from './WizardParts';

const { colors, typography, tones } = theme;

const ARROW = require('../../assets/icons/arrow-right.png');
const STEPS = [
  'What would you like to grow?',
  'What should we call this goal?',
  'When will you work on it?',
  'Last one: how much each day?',
];

const GoalWizard = ({
  navigation,
  heading,
  initial,
  submitText,
  submitIcon,
  onSubmit,
}) => {
  const toast = useToast();
  const constants = useSelector(state => state.goal.constants);
  const [tomorrow] = useState(() => addDays(toDay(new Date()), 1));
  const [start] = useState(() => initial ?? blankGoal(tomorrow));
  const [category, setCategory] = useState(start.category);
  const [title, setTitle] = useState(start.title);
  const [description, setDescription] = useState(start.description);
  const [assisted, setAssisted] = useState(start.assisted);
  const [timeline, setTimeline] = useState(start.timeline);
  const [endDate, setEndDate] = useState(start.endDate);
  const [days, setDays] = useState(start.days);
  const [commitment, setCommitment] = useState(start.commitment);
  const [times, setTimes] = useState(start.times);
  const [writing, setWriting] = useState(false);
  const [saving, setSaving] = useState(false);
  const { step, direction, back, next } = useSteps(navigation);
  const last = step === STEPS.length - 1;
  const ready = [category, title.trim(), days.length, true][step];

  // A time saved earlier that is not one of the usual choices still shows.
  const timeOptions = useMemo(
    () =>
      [...new Set([...REMINDER_TIMES, ...start.times])].sort().map(t => [t, t]),
    [start],
  );

  const toggleDay = useCallback(day => setDays(toggle(day)), []);
  const toggleTime = useCallback(time => setTimes(toggle(time)), []);

  const describe = async () => {
    setWriting(true);
    try {
      const reply = await request(
        '/goal/generate-ai-description',
        'POST',
        { category, title: title.trim() },
        CONFIG.AI_TIMEOUT,
      );
      setDescription(
        reply.description.slice(0, constants.limits.descriptionMax),
      );
      setAssisted(true);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setWriting(false);
    }
  };

  const submit = async () => {
    Keyboard.dismiss();
    const body = toBody(
      {
        category,
        title,
        description,
        assisted,
        timeline,
        endDate,
        days,
        commitment,
        times,
      },
      constants.weekdays,
    );
    const changes = initial
      ? changesFrom(body, toBody(initial, constants.weekdays))
      : body;
    if (!Object.keys(changes).length) {
      toast.error('Nothing has changed yet.');
      return;
    }
    setSaving(true);
    await onSubmit(changes);
    setSaving(false);
  };

  const templates = constants.goalTemplates[category] ?? [];

  const pages = [
    <CategoryGrid
      options={constants.goalCategories.all}
      selected={category}
      onSelect={setCategory}
    />,
    <>
      {templates.length > 0 && (
        <Chips
          options={templates.map(v => [v, v])}
          selected={title}
          onSelect={setTitle}
        />
      )}
      <InputField
        label="Title"
        style={styles.field}
        value={title}
        onChangeText={setTitle}
        maxLength={constants.limits.titleMax}
      />
      <TextArea
        label="Description (optional)"
        accent={colors.primaryLight}
        value={description}
        onChangeText={setDescription}
        maxLength={constants.limits.descriptionMax}
      />
      <TouchableOpacity
        onPress={describe}
        disabled={writing || !title.trim()}
        accessibilityRole="button"
      >
        <Text style={styles.link}>
          {writing ? 'Writing…' : 'Write it for me with AI'}
        </Text>
      </TouchableOpacity>
    </>,
    <>
      <Text style={styles.heading}>Timeline</Text>
      <Chips
        options={constants.timelineTypes.map(v => [v, words(v)])}
        selected={timeline}
        onSelect={setTimeline}
      />
      {timeline === 'custom' && (
        <>
          <Text style={styles.text}>Pick the last day</Text>
          <DateStrip
            today={tomorrow}
            history={1}
            future={364}
            selected={endDate}
            onSelect={setEndDate}
            accent={colors.primaryLight}
          />
        </>
      )}

      <Text style={styles.heading}>Days</Text>
      <Chips
        options={constants.weekdays.map(v => [v, words(v).slice(0, 3)])}
        selected={days}
        onSelect={toggleDay}
      />
    </>,
    <>
      <Text style={styles.heading}>Time per day</Text>
      <Chips
        options={constants.dailyCommitments.map(v => [v, v])}
        selected={commitment}
        onSelect={setCommitment}
      />

      <Text style={styles.heading}>Reminders</Text>
      <Chips options={timeOptions} selected={times} onSelect={toggleTime} />
      <View style={styles.summary}>
        <Text style={styles.summaryTitle}>{title}</Text>
        <Text style={styles.text}>
          {words(timeline)} · {days.length} {days.length > 1 ? 'days' : 'day'} a
          week · {commitment} a day
        </Text>
      </View>
    </>,
  ];

  return (
    <SubscreenLayout
      title={heading}
      background={tones.goals.background}
      onBack={step ? back : navigation.goBack}
      top={<StepBar step={step} count={STEPS.length} />}
      scrollKey={step}
      footer={
        <GradientButton
          title={last ? submitText : 'Continue'}
          icon={last ? submitIcon : ARROW}
          height={48}
          disabled={!ready}
          loading={saving}
          onPress={last ? submit : next}
        />
      }
    >
      <StepSlide key={step} direction={direction}>
        <Guide text={STEPS[step]} />
        {pages[step]}
      </StepSlide>
    </SubscreenLayout>
  );
};

export default GoalWizard;

const createStyles = () =>
  StyleSheet.create({
    heading: {
      marginTop: 18,
      marginBottom: 8,
      color: colors.ink,
      fontFamily: typography.semiBold,
      fontSize: 15,
    },

    text: {
      marginVertical: 8,
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 12,
    },

    field: {
      marginTop: 14,
    },

    summary: {
      marginTop: 20,
      paddingHorizontal: 16,
      paddingTop: 12,
      borderRadius: 20,
      borderWidth: 1.5,
      borderColor: colors.primaryLight,
      backgroundColor: colors.white,
    },

    summaryTitle: {
      color: colors.ink,
      fontFamily: typography.semiBold,
      fontSize: 15,
    },

    link: {
      paddingVertical: 8,
      color: colors.primaryLight,
      fontFamily: typography.semiBold,
      fontSize: 13,
    },
  });

const styles = createStyles();
