/**
 * @file Habit.slice.jsx
 * @module redux/slices/Habit
 * @description The signed-in user's habits and the server's options for making one. Not
 * persisted, and emptied whenever the account changes.
 */

import { createSlice, isAnyOf } from '@reduxjs/toolkit';
import CONFIG from '../config/Config.config';
import { callThunk } from '../util/ApiThunk.util';
import { request } from '../util/Request.util';
import { deleteAccount, loginUser, logoutUser } from './Auth.slice';

export const loadHabits = callThunk('habit/load', async () => {
  const [list, meta] = await Promise.all([
    request('/habit/get-all-habits'),
    request('/habit/get-habit-categories'),
  ]);
  return { ...list, ...meta };
});
export const createHabit = callThunk('habit/create', body =>
  request('/habit/generate-new-habit', 'POST', body, CONFIG.AI_TIMEOUT),
);
export const updateHabit = callThunk('habit/update', ({ id, ...body }) =>
  request(`/habit/update-habit/${id}`, 'PATCH', body),
);
export const tickHabit = callThunk('habit/tick', ({ id, ...body }) =>
  request(`/habit/mark-actionable-complete/${id}`, 'PATCH', body),
);
export const deleteHabit = callThunk('habit/delete', id =>
  request(`/habit/delete-habit/${id}`, 'DELETE'),
);

export const selectHabit = id => state =>
  state.habit.list.find(habit => habit._id === id);

const initialState = { list: [], constants: null, status: 'loading' };

const replace = (state, habit) => {
  const i = state.list.findIndex(item => item._id === habit._id);
  if (i >= 0) state.list[i] = habit;
};

const habitSlice = createSlice({
  name: 'habit',
  initialState,
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(loadHabits.pending, state => {
        if (state.status === 'error') state.status = 'loading';
      })
      .addCase(loadHabits.rejected, state => {
        if (state.status !== 'ready') state.status = 'error';
      })
      .addCase(loadHabits.fulfilled, (state, { payload }) => {
        state.status = 'ready';
        state.list = payload.allHabits;
        state.constants = payload.habitConstants;
      })
      .addCase(createHabit.fulfilled, (state, { payload }) => {
        state.list.unshift(payload.newHabit);
      })
      .addCase(updateHabit.fulfilled, (state, { payload }) => {
        replace(state, payload.updatedHabit);
      })
      .addCase(tickHabit.fulfilled, (state, { payload }) => {
        replace(state, payload.habit);
      })
      .addCase(deleteHabit.fulfilled, (state, { meta }) => {
        state.list = state.list.filter(habit => habit._id !== meta.arg);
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

export default habitSlice.reducer;
