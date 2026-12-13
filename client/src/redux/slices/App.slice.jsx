/**
 * @file App.slice.jsx
 * @module redux/slices/App
 * @description App-level flags that must survive restarts. `onboardingSeen` is false only on
 * the very first launch, so the tour is shown once. `deletedAccount` is set while this device's
 * account is deleted but can still be recovered: `{ email, recoverUntil, recoverAt }`, where
 * `recoverAt` exists once an appeal is approved.
 */

import { createSlice } from '@reduxjs/toolkit';
import { appealRecovery, deleteAccount, loginUser } from './Auth.slice';

const appSlice = createSlice({
  name: 'app',
  initialState: { onboardingSeen: false, deletedAccount: null },
  reducers: {
    completeOnboarding: state => {
      state.onboardingSeen = true;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(deleteAccount.fulfilled, (state, { payload }) => {
        const { email, recoverUntil } = payload;
        state.deletedAccount = { email, recoverUntil, recoverAt: null };
      })
      .addCase(loginUser.fulfilled, state => {
        state.deletedAccount = null;
      })
      .addCase(loginUser.rejected, (state, { payload, meta }) => {
        if (payload?.code !== 'ACCOUNT_DELETED') return;
        const { recoverUntil, recoverAt } = payload;
        state.deletedAccount = {
          email: meta.arg.email,
          recoverUntil,
          recoverAt,
        };
      })
      .addCase(appealRecovery.fulfilled, (state, { payload }) => {
        if (state.deletedAccount) {
          state.deletedAccount.recoverAt = payload.recoverAt;
        }
      });
  },
});

export const { completeOnboarding } = appSlice.actions;

export default appSlice.reducer;
