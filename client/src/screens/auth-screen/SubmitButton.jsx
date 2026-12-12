/**
 * @file SubmitButton.jsx
 * @module screens/auth-screen/SubmitButton
 * @description The footer button of every auth screen. It alone subscribes to the loading flag,
 * so a request starting or ending re-renders the button and not the screen.
 */

import React, { memo } from 'react';
import { useSelector } from 'react-redux';
import { selectAuthLoading } from '../../redux/slices/Auth.slice';
import GradientButton from '../../utilities/custom-components/gradient-button/GradientButton.util';

const SubmitButton = props => (
  <GradientButton
    {...props}
    loading={useSelector(selectAuthLoading)}
    height={48}
  />
);

export default memo(SubmitButton);
