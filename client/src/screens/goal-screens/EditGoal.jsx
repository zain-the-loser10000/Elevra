/**
 * @file EditGoal.jsx
 * @module screens/goal-screens/EditGoal
 * @description Every answer of a goal can change. A new schedule keeps the finished steps and
 * plans the rest again from today, so it asks first.
 */

import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { selectGoal, updateGoal } from '../../redux/slices/Goal.slice';
import CustomModal from '../../utilities/custom-components/modal/Modal.util';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import { fromGoal, PLAN_KEYS } from './goal.utils';
import GoalWizard from './GoalWizard';

const CHECK = require('../../assets/icons/check.png');
const SPARKLE = require('../../assets/icons/sparkle.png');

const EditGoal = ({ navigation, route }) => {
  const { id } = route.params;
  const dispatch = useDispatch();
  const toast = useToast();
  const goal = useSelector(selectGoal(id));
  const [initial] = useState(() => goal && fromGoal(goal));
  const [pending, setPending] = useState(null);

  const save = async changes => {
    try {
      const { message } = await dispatch(
        updateGoal({ id, ...changes }),
      ).unwrap();
      toast.success(message);
      navigation.goBack();
    } catch (error) {
      toast.error(error.message);
    }
  };

  const submit = changes =>
    PLAN_KEYS.some(key => key in changes) ? setPending(changes) : save(changes);

  if (!initial) return null;

  return (
    <>
      <GoalWizard
        navigation={navigation}
        heading="Edit goal"
        initial={initial}
        submitText="Save changes"
        submitIcon={CHECK}
        onSubmit={submit}
      />
      <CustomModal
        visible={!!pending}
        icon={SPARKLE}
        title="Plan your steps again?"
        message="Steps you finished stay. The rest are planned again from today to fit the new schedule."
        onClose={() => setPending(null)}
        confirmText="Plan again"
        onConfirm={async () => {
          await save(pending);
          setPending(null);
        }}
        cancelText="Cancel"
      />
    </>
  );
};

export default EditGoal;
