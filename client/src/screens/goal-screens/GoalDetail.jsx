/**
 * @file GoalDetail.jsx
 * @module screens/goal-screens/GoalDetail
 * @description One goal: its progress, the AI roadmap and its steps. Steps are ticked off in
 * Tasks, each on its day, and the goal completes with the last one. Completing it here completes
 * every step.
 */

import React, { Fragment, memo, useCallback, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import {
  completeGoal,
  deleteGoal,
  selectGoal,
} from '../../redux/slices/Goal.slice';
import { theme } from '../../styles/Themes';
import { useCelebrate } from '../../utilities/custom-components/celebration/Celebration.util';
import GradientButton from '../../utilities/custom-components/gradient-button/GradientButton.util';
import CustomModal from '../../utilities/custom-components/modal/Modal.util';
import ProgressBar from '../../utilities/custom-components/progress-bar/ProgressBar.util';
import Tick from '../../utilities/custom-components/tick/Tick.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import { words } from '../../utilities/text.utils';
import SubscreenLayout from '../profile-screens/profile-subscreens/SubscreenLayout';

const { colors, typography, tones } = theme;

const CHECK = require('../../assets/icons/check.png');
const TRASH = require('../../assets/icons/trash.png');
const TASKS = require('../../assets/navigator-icons/tasks.png');
const CHEVRON = require('../../assets/icons/chevron-right.png');

const Step = memo(({ title, done }) => (
  <View style={styles.step}>
    <Tick done={done} size={20} />
    <Text style={[styles.stepText, done && styles.doneText]}>{title}</Text>
  </View>
));

// The roadmap is Markdown; only its headings and bullets need to look different.
const Roadmap = ({ text }) => (
  <ScrollView style={styles.roadmap}>
    {text.split('\n').map((line, i) => (
      <Text key={i} style={line.startsWith('#') ? styles.phase : styles.text}>
        {line
          .replace(/^#+\s*/, '')
          .replace(/^(\s*)[-*]\s+/, '$1• ')
          .replace(/\*\*/g, '')}
      </Text>
    ))}
  </ScrollView>
);

const Action = ({ label, color = colors.ink, onPress }) => (
  <TouchableOpacity
    style={styles.action}
    onPress={onPress}
    accessibilityRole="button"
  >
    <Text style={[styles.actionText, { color }]}>{label}</Text>
  </TouchableOpacity>
);

const GoalDetail = ({ navigation, route }) => {
  const { id } = route.params;
  const dispatch = useDispatch();
  const toast = useToast();
  const celebrate = useCelebrate();
  const goal = useSelector(selectGoal(id));
  const [modal, setModal] = useState(null);
  const close = useCallback(() => setModal(null), []);

  const run = useCallback(
    async action => {
      try {
        const { message } = await dispatch(action).unwrap();
        return message;
      } catch (error) {
        toast.error(error.message);
        return null;
      }
    },
    [dispatch, toast],
  );

  // Deleted just now: nothing to draw while the screen slides away.
  if (!goal) return null;

  const open = goal.tasks.filter(task => !task.isCompleted);
  const finished = goal.tasks.filter(task => task.isCompleted);
  const total = goal.tasks.length;

  const complete = async () => {
    const message = await run(completeGoal(id));
    close();
    if (message) celebrate(`You completed “${goal.title}”.`);
  };

  const remove = async () => {
    const message = await run(deleteGoal(id));
    if (!message) return;
    toast.success(message);
    navigation.goBack();
  };

  return (
    <SubscreenLayout
      title={words(goal.category)}
      background={tones.goals.background}
      onBack={navigation.goBack}
      footer={
        goal.status === 'active' && (
          <GradientButton
            title="Mark goal completed"
            icon={CHECK}
            height={48}
            onPress={() => setModal('complete')}
          />
        )
      }
    >
      <View style={styles.card}>
        <Text style={styles.name}>{goal.title}</Text>
        {!!goal.description && (
          <Text style={styles.text}>{goal.description}</Text>
        )}
        <ProgressBar
          progress={total ? finished.length / total : 0}
          color={colors.primaryLight}
        />
        <Text style={styles.text}>
          {finished.length} of {total} steps done · {goal.dailyCommitment} a day
          · ends {new Date(goal.endDate).toDateString().slice(4)}
        </Text>
      </View>

      <View style={styles.actions}>
        {!!goal.aiGeneratedRoadmap && (
          <Action label="Roadmap" onPress={() => setModal('roadmap')} />
        )}
        <Action
          label="Edit"
          onPress={() => navigation.navigate('EditGoal', { id })}
        />
        <Action
          label="Delete"
          color={colors.error}
          onPress={() => setModal('delete')}
        />
      </View>

      {goal.status === 'active' && (
        <TouchableOpacity
          style={styles.hint}
          activeOpacity={0.8}
          onPress={() => navigation.navigate('Main', { screen: 'Tasks' })}
          accessibilityRole="button"
        >
          <Image source={TASKS} style={styles.hintIcon} />
          <Text style={styles.hintText}>
            Tick your steps off in Tasks, each on its day. The goal completes
            with the last one.
          </Text>
          <Image source={CHEVRON} style={styles.chevron} />
        </TouchableOpacity>
      )}

      {open.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.section}>Up next</Text>
          {open.map((task, i) => (
            <Fragment key={task._id}>
              {task.phase !== open[i - 1]?.phase && (
                <Text style={styles.phase}>{task.phase}</Text>
              )}
              <Step title={task.title} done={false} />
            </Fragment>
          ))}
        </View>
      )}

      {finished.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.section}>Done · {finished.length}</Text>
          {finished.map(task => (
            <Step key={task._id} title={task.title} done />
          ))}
        </View>
      )}

      <CustomModal
        visible={modal === 'roadmap'}
        position="bottom"
        title="Roadmap"
        onClose={close}
        cancelText="Close"
      >
        <Roadmap text={goal.aiGeneratedRoadmap ?? ''} />
      </CustomModal>
      <CustomModal
        visible={modal === 'complete'}
        icon={CHECK}
        title="Complete this goal?"
        message="Every step and its task will be marked done."
        onClose={close}
        confirmText="Complete"
        onConfirm={complete}
        cancelText="Cancel"
      />
      <CustomModal
        visible={modal === 'delete'}
        icon={TRASH}
        iconColor={colors.error}
        title="Delete this goal?"
        message="Its steps and tasks are deleted too. This cannot be undone."
        onClose={close}
        confirmText="Delete"
        onConfirm={remove}
        cancelText="Cancel"
      />
    </SubscreenLayout>
  );
};

export default GoalDetail;

const createStyles = () =>
  StyleSheet.create({
    card: {
      padding: 18,
      borderRadius: 22,
      gap: 8,
      marginBottom: 12,
      backgroundColor: colors.white,
    },

    name: {
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 18,
    },

    text: {
      color: colors.textMuted,
      fontFamily: typography.regular,
      fontSize: 12,
      lineHeight: 18,
    },

    actions: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 12,
    },

    action: {
      flex: 1,
      paddingVertical: 10,
      alignItems: 'center',
      borderRadius: 20,
      backgroundColor: colors.white,
    },

    actionText: {
      fontFamily: typography.semiBold,
      fontSize: 13,
    },

    hint: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 14,
      marginBottom: 12,
      borderRadius: 20,
      borderWidth: 1.5,
      borderColor: colors.primaryLight,
      backgroundColor: colors.white,
    },

    hintIcon: {
      width: 22,
      height: 22,
      tintColor: colors.primaryLight,
    },

    hintText: {
      flex: 1,
      color: colors.ink,
      fontFamily: typography.medium,
      fontSize: 12,
      lineHeight: 18,
    },

    chevron: {
      width: 16,
      height: 16,
      tintColor: colors.primaryLight,
    },

    section: {
      color: colors.ink,
      fontFamily: typography.bold,
      fontSize: 15,
    },

    phase: {
      marginTop: 4,
      color: colors.primaryLight,
      fontFamily: typography.semiBold,
      fontSize: 13,
    },

    step: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
    },

    stepText: {
      flex: 1,
      color: colors.ink,
      fontFamily: typography.regular,
      fontSize: 13,
      lineHeight: 20,
    },

    doneText: {
      color: colors.textMuted,
      textDecorationLine: 'line-through',
    },

    roadmap: {
      maxHeight: 360,
      marginVertical: 12,
    },
  });

const styles = createStyles();
