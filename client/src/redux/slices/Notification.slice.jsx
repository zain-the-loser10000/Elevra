/**
 * @file Notification.slice.jsx
 * @module redux/slices/Notification
 * @description The pushes the server has sent this user. Not persisted, and emptied whenever the
 * account changes.
 */

import { createSlice, isAnyOf } from '@reduxjs/toolkit';
import { apiThunk } from '../util/ApiThunk.util';
import { deleteAccount, loginUser, logoutUser } from './Auth.slice';

export const loadNotifications = apiThunk(
  'notification/load',
  '/notification/get-all-notifications',
  'GET',
);
export const readAll = apiThunk(
  'notification/readAll',
  '/notification/mark-all-read',
  'PATCH',
);

const initialState = { list: [], unread: 0, status: 'loading' };

const notificationSlice = createSlice({
  name: 'notification',
  initialState,
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(loadNotifications.pending, state => {
        if (state.status === 'error') state.status = 'loading';
      })
      .addCase(loadNotifications.rejected, state => {
        if (state.status !== 'ready') state.status = 'error';
      })
      .addCase(loadNotifications.fulfilled, (state, { payload }) => {
        state.status = 'ready';
        state.list = payload.notifications;
        state.unread = payload.unreadCount;
      })
      .addCase(readAll.fulfilled, state => {
        state.unread = 0;
        state.list.forEach(item => {
          item.isRead = true;
        });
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

export default notificationSlice.reducer;
