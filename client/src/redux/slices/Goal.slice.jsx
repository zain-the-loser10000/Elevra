/**
 * @file Goal.slice.jsx
 * @module redux/slices/Goal
 * @description The signed-in user's goals and the server's options for making one. Not
 * persisted, and emptied whenever the account changes.
 */

import { createSlice, isAnyOf } from '@reduxjs/toolkit';
import CONFIG from '../config/Config.config';
import { callThunk } from '../util/ApiThunk.util';
import { request } from '../util/Request.util';
import { deleteAccount, loginUser, logoutUser } from './Auth.slice';

export const loadGoals = callThunk('goal/load', async () => {
  const [list, meta] = await Promise.all([
    request('/goal/get-user-goals'),
    request('/goal/get-goals-categories'),
  ]);
  return { ...list, ...meta };
});
export const createGoal = callThunk('goal/create', body =>
  request('/goal/generate-new-goal', 'POST', body, CONFIG.AI_TIMEOUT),
);
// A new schedule makes the server write the open steps again, which takes as long as creating.
export const updateGoal = callThunk('goal/update', ({ id, ...body }) =>
  request(`/goal/update-goal/${id}`, 'PATCH', body, CONFIG.AI_TIMEOUT),
);
export const completeGoal = callThunk('goal/complete', id =>
  request(`/goal/mark-goal-completed/${id}`, 'PATCH'),
);
export const deleteGoal = callThunk('goal/delete', id =>
  request(`/goal/delete-goal/${id}`, 'DELETE'),
);

export const selectGoal = id => state =>
  state.goal.list.find(goal => goal._id === id);

const initialState = { list: [], constants: null, status: 'loading' };

const replace = (state, goal) => {
  const i = state.list.findIndex(item => item._id === goal._id);
  if (i >= 0) state.list[i] = goal;
};

const goalSlice = createSlice({
  name: 'goal',
  initialState,
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(loadGoals.pending, state => {
        if (state.status === 'error') state.status = 'loading';
      })
      .addCase(loadGoals.rejected, state => {
        if (state.status !== 'ready') state.status = 'error';
      })
      .addCase(loadGoals.fulfilled, (state, { payload }) => {
        state.status = 'ready';
        state.list = payload.allGoals;
        state.constants = payload.goalConstants;
      })
      .addCase(createGoal.fulfilled, (state, { payload }) => {
        state.list.unshift(payload.newGoal);
      })
      .addCase(updateGoal.fulfilled, (state, { payload }) => {
        replace(state, payload.updatedGoal);
      })
      .addCase(completeGoal.fulfilled, (state, { payload }) => {
        replace(state, payload.goal);
      })
      .addCase(deleteGoal.fulfilled, (state, { meta }) => {
        state.list = state.list.filter(goal => goal._id !== meta.arg);
      })
      .addMatcher(
        isAnyOf(
          loginUser.fulfilled,
          logoutUser.fulfilled,
          logoutUser.rejected,
          deleteAccount.fulfilled,
        ),
        () => initialState,
      );
  },
});

export default goalSlice.reducer;
