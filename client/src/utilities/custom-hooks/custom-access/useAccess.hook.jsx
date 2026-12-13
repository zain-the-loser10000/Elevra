/**
 * @file useAccess.hook.jsx
 * @module utilities/custom-hooks/custom-access/useAccess
 * @description Whether the signed-in user may still add and change things: a live paid plan, or a
 * free trial that has not run out. The server enforces the same rule.
 */

import { useSelector } from 'react-redux';
import { selectUser } from '../../../redux/slices/Auth.slice';

const PAID_PLANS = ['monthly', 'yearly'];
const LIVE = ['active', 'trialing', 'past_due'];

export const hasAccess = user =>
  PAID_PLANS.includes(user?.subscriptionPlan)
    ? LIVE.includes(user.subscriptionStatus)
    : !user?.trialExpiration || new Date(user.trialExpiration) > new Date();

export const useAccess = () => hasAccess(useSelector(selectUser));
