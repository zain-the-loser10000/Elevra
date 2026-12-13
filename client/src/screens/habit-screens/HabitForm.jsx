/**
 * @file HabitForm.jsx
 * @module screens/habit-screens/HabitForm
 * @description A new habit, or given `id` every answer of an existing one, in five steps. An
 * edit sends only what changed. Picking a sound plays it.
 */

import React, { useCallback, useMemo, useState } from 'react';
import {
  Keyboard,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import NativeSoundPlayer from '../../native-modules/NativeSoundPlayer';
import CONFIG from '../../redux/config/Config.config';
import {
  createHabit,
  selectHabit,
  updateHabit,
} from '../../redux/slices/Habit.slice';
import { request } from '../../redux/util/Request.util';
import { theme } from '../../styles/Themes';
import Chips from '../../utilities/custom-components/chips/Chips.util';
import GradientButton from '../../utilities/custom-components/gradient-button/GradientButton.util';
import InputField from '../../utilities/custom-components/input-field/InputField.util';
import TextArea from '../../utilities/custom-components/text-area/TextArea.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import { words } from '../../utilities/text.utils';
import {
  changesFrom,
  REMINDER_TIMES,
  toggle,
} from '../goal-screens/goal.utils';
import {
  CategoryGrid,
  Guide,
  StepBar,
  StepSlide,
  useSteps,
} from '../goal-screens/WizardParts';
import SubscreenLayout from '../profile-screens/profile-subscreens/SubscreenLayout';
import { ACTIONS, blankHabit, fromHabit, toBody } from './habit.utils';

const { colors, typography, tones } = theme;

const ARROW = require('../../assets/icons/arrow-right.png');
const CHECK = require('../../assets/icons/check.png');
const SPARKLE = require('../../assets/icons/sparkle.png');
const ACTIONABLE_MAX = 200;
const LABELS = {
  stop: 'I will stop',
  start: 'I will start',
  continue: 'I will keep',
};
const STEPS = [
  'Build a habit or break one?',
  'What is the habit?',
  'Stop, Start, Continue',
  'When will you do it?',
  'How should I remind you?',
];

const HabitForm = ({ navigation, route }) => {
  const id = route.params?.id;
  const dispatch = useDispatch();
  const toast = useToast();
  const constants = useSelector(state => state.habit.constants);
  const habit = useSelector(selectHabit(id));
  const [start] = useState(() => (habit ? fromHabit(habit) : blankHabit));
  const [answers, setAnswers] = useState(start);
  const [writing, setWriting] = useState(false);
  const [saving, setSaving] = useState(false);
  const { step, direction, back, next } = useSteps(navigation);
  const last = step === STEPS.length - 1;
  const { category, habitType, title, why, actionables, timeline, days } =
    answers;

  const set = useCallback(
    patch => setAnswers(current => ({ ...current, ...patch })),
    [],
  );
  const setCategory = useCallback(value => set({ category: value }), [set]);
  const setType = useCallback(value => set({ habitType: value }), [set]);
  const setTimeline = useCallback(value => set({ timeline: value }), [set]);
  const toggleDay = useCallback(
    day =>
      setAnswers(current => ({ ...current, days: toggle(day)(current.days) })),
    [],
  );
  const toggleTime = useCallback(
    time =>
      setAnswers(current => ({
        ...current,
        times: toggle(time)(current.times),
      })),
    [],
  );
  const setSound = useCallback(
    sound => {
      set({ sound });
      if (sound !== 'silent') NativeSoundPlayer?.play(sound);
    },
    [set],
  );

  const templates = useMemo(
    () => constants.templates[category]?.[habitType] ?? [],
    [constants, category, habitType],
  );
  const useTemplate = useCallback(
    name => {
      const {
        stop,
        start: begin,
        continue: keep,
      } = templates.find(item => item.title === name);
      set({ title: name, actionables: { stop, start: begin, continue: keep } });
    },
    [templates, set],
  );
  const timeOptions = useMemo(
    () =>
      [...new Set([...REMINDER_TIMES, ...start.times])].sort().map(t => [t, t]),
    [start],
  );

  const customDays = Number(answers.customDays);
  const validDays =
    timeline !== 'custom' ||
    (Number.isInteger(customDays) &&
      customDays > 0 &&
      customDays <= constants.limits.maxCustomDays);
  const ready = [
    category,
    title.trim(),
    ACTIONS.every(action => actionables[action].trim()),
    days.length && validDays,
    true,
  ][step];

  const write = async () => {
    setWriting(true);
    try {
      const reply = await request(
        '/habit/generate-ai-habit-actionable',
        'POST',
        { category, habitType, title: title.trim() },
        CONFIG.AI_TIMEOUT,
      );
      set({
        actionables: Object.fromEntries(
          ACTIONS.map(action => [
            action,
            reply.actionables[action].slice(0, ACTIONABLE_MAX),
          ]),
        ),
      });
    } catch (error) {
      toast.error(error.message);
    } finally {
      setWriting(false);
    }
  };

  const submit = async () => {
    Keyboard.dismiss();
    const body = toBody(answers, constants.weekdays);
    const changes = habit
      ? changesFrom(body, toBody(start, constants.weekdays))
      : {
          ...body,
          isCustomHabit: !templates.some(item => item.title === body.title),
        };
    if (!Object.keys(changes).length) {
      toast.error('Nothing has changed yet.');
      return;
    }
    setSaving(true);
    try {
      const { message } = await dispatch(
        habit ? updateHabit({ id, ...changes }) : createHabit(changes),
      ).unwrap();
      toast.success(message);
      navigation.goBack();
    } catch (error) {
      toast.error(error.message);
      setSaving(false);
    }
  };

  const pages = [
    <>
      <View style={styles.types}>
        <Chips
          options={constants.types.all.map(v => [
            v,
            v === 'make' ? 'Build a good one' : 'Break a bad one',
          ])}
          selected={habitType}
          onSelect={setType}
          accent={colors.teal}
        />
      </View>
      <CategoryGrid
        options={constants.habitCategories.all}
        selected={category}
        onSelect={setCategory}
      />
    </>,
    <>
      {templates.length > 0 && (
        <Chips
          options={templates.map(item => [item.title, item.title])}
          selected={title}
          onSelect={useTemplate}
          accent={colors.teal}
        />
      )}
      <InputField
        label="Title"
        style={styles.field}
        value={title}
        onChangeText={value => set({ title: value })}
        maxLength={constants.limits.titleMax}
      />
      <TextArea
        label="Why does it matter? (optional)"
        accent={colors.teal}
        value={why}
        onChangeText={value => set({ why: value })}
        maxLength={constants.limits.whyMax}
      />
    </>,
    <View style={styles.actions}>
      {ACTIONS.map(action => (
        <TextArea
          key={action}
          label={LABELS[action]}
          accent={colors.teal}
          value={actionables[action]}
          onChangeText={value =>
            set({ actionables: { ...actionables, [action]: value } })
          }
          maxLength={ACTIONABLE_MAX}
        />
      ))}
      <TouchableOpacity
        onPress={write}
        disabled={writing}
        accessibilityRole="button"
      >
        <Text style={styles.link}>
          {writing ? 'Writing…' : 'Write them for me with AI'}
        </Text>
      </TouchableOpacity>
    </View>,
    <>
      <Text style={styles.heading}>For how long</Text>
      <Chips
        options={constants.timelines.map(v => [v, words(v)])}
        selected={timeline}
        onSelect={setTimeline}
        accent={colors.teal}
      />
      {timeline === 'custom' && (
        <InputField
          label="Number of days"
          style={styles.field}
          value={answers.customDays}
          onChangeText={value => set({ customDays: value })}
          keyboardType="number-pad"
          maxLength={3}
        />
      )}

      <Text style={styles.heading}>Days</Text>
      <Chips
        options={constants.weekdays.map(v => [v, words(v).slice(0, 3)])}
        selected={days}
        onSelect={toggleDay}
        accent={colors.teal}
      />
    </>,
    <>
      <Text style={styles.heading}>Reminders</Text>
      <Chips
        options={timeOptions}
        selected={answers.times}
        onSelect={toggleTime}
        accent={colors.teal}
      />

      <Text style={styles.heading}>Tune</Text>
      <Chips
        options={constants.notificationSounds.map(v => [v, words(v)])}
        selected={answers.sound}
        onSelect={setSound}
        accent={colors.teal}
      />
    </>,
  ];

  return (
    <SubscreenLayout
      title={habit ? 'Edit habit' : 'New habit'}
      background={tones.habits.background}
      onBack={step ? back : navigation.goBack}
      top={<StepBar step={step} count={STEPS.length} />}
      scrollKey={step}
      footer={
        <GradientButton
          title={last ? (habit ? 'Save changes' : 'Create habit') : 'Continue'}
          icon={last ? (habit ? CHECK : SPARKLE) : ARROW}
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

export default HabitForm;

const createStyles = () =>
  StyleSheet.create({
    actions: {
      gap: 10,
    },

    types: {
      marginBottom: 14,
    },

    heading: {
      marginTop: 18,
      marginBottom: 8,
      color: colors.ink,
      fontFamily: typography.semiBold,
      fontSize: 15,
    },

    field: {
      marginTop: 14,
    },

    link: {
      paddingVertical: 8,
      color: colors.teal,
      fontFamily: typography.semiBold,
      fontSize: 13,
    },
  });

const styles = createStyles();
