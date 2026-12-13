/**
 * @file CreateGoal.jsx
 * @module screens/goal-screens/CreateGoal
 * @description A new goal. From the answers the server writes the roadmap and one dated step,
 * a goal todo, for every session.
 */

import React from 'react';
import { useDispatch } from 'react-redux';
import { createGoal } from '../../redux/slices/Goal.slice';
import { useToast } from '../../utilities/custom-components/toast/Toast.util';
import GoalWizard from './GoalWizard';

const SPARKLE = require('../../assets/icons/sparkle.png');

const CreateGoal = ({ navigation }) => {
  const dispatch = useDispatch();
  const toast = useToast();

  const create = async body => {
    try {
      const { message, newGoal } = await dispatch(createGoal(body)).unwrap();
      toast.success(message);
      navigation.replace('GoalDetail', { id: newGoal._id });
    } catch (error) {
      toast.error(error.message);
    }
  };

  return (
    <GoalWizard
      navigation={navigation}
      heading="New goal"
      submitText="Create my plan"
      submitIcon={SPARKLE}
      onSubmit={create}
    />
  );
};

export default CreateGoal;
