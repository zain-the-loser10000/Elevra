/**
 * @file Journal.slice.jsx
 * @module redux/slices/Journal
 * @description The server's journal prompts and the signed-in user's entries, keyed by type
 * and day. Not persisted, and emptied whenever the account changes.
 */

import { createAsyncThunk, createSlice, isAnyOf } from '@reduxjs/toolkit';
import { apiThunk } from '../util/ApiThunk.util';
import { request } from '../util/Request.util';
import { deleteAccount, loginUser, logoutUser } from './Auth.slice';

/** The entries and the server's categories (prompts), together. */
export const loadJournals = createAsyncThunk(
  'journal/load',
  async (_, { rejectWithValue }) => {
    try {
      const [list, meta] = await Promise.all([
        request('/journal/get-all-journals'),
        request('/journal/get-journals-categories'),
      ]);
      return { ...list, ...meta };
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);
export const saveJournal = apiThunk(
  'journal/save',
  '/journal/create-new-journal',
);

/** `date` is 'YYYY-MM-DD' or the server's ISO string; a weekly review uses its Sunday. */
export const entryKey = (type, date) => `${type}:${date.slice(0, 10)}`;

const initialState = { entries: {}, categories: null, status: 'loading' };

// { MEMORABLE_MOMENT: "I'll remember..." } -> [['memorableMoment', "I'll remember..."]]
const toFields = ({ all, ...prompts }) =>
  Object.entries(prompts).map(([key, label]) => [
    key.toLowerCase().replace(/_(\w)/g, (_, letter) => letter.toUpperCase()),
    label,
  ]);

const journalSlice = createSlice({
  name: 'journal',
  initialState,
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(loadJournals.pending, state => {
        state.status = 'loading';
      })
      .addCase(loadJournals.rejected, state => {
        state.status = 'error';
      })
      .addCase(loadJournals.fulfilled, (state, { payload }) => {
        const { dailyPrompts, weeklyPrompts, metadata } =
          payload.journalCategories;
        state.status = 'ready';
        state.categories = {
          DAILY: toFields(dailyPrompts),
          WEEKLY: toFields(weeklyPrompts),
          limit: metadata.characterLimit,
        };
        state.entries = Object.fromEntries(
          payload.allJournals.map(entry => [
            entryKey(entry.journalType, entry.targetDate),
            entry,
          ]),
        );
      })
      .addCase(saveJournal.fulfilled, (state, { payload: { newJournal } }) => {
        const key = entryKey(newJournal.journalType, newJournal.targetDate);
        state.entries[key] = newJournal;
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

export default journalSlice.reducer;
