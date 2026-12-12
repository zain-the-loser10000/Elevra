/**
 * @file App.slice.jsx
 * @module redux/slices/App
 * @description App-level flags that must survive restarts. `onboardingSeen` is false only on
 * the very first launch, so the tour is shown once.
 */

import { createSlice } from '@reduxjs/toolkit';

const appSlice = createSlice({
  name: 'app',
  initialState: { onboardingSeen: false },
  reducers: {
    completeOnboarding: state => {
      state.onboardingSeen = true;
    },
  },
});

export const { completeOnboarding } = appSlice.actions;

export default appSlice.reducer;
