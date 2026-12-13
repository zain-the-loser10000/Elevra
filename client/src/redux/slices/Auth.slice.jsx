/**
 * @file Auth.slice.jsx
 * @module redux/slices/Auth
 * @description One thunk per /auth and /user endpoint. The session is the server's httpOnly cookie, so the
 * store keeps only `user`, the one-time `resetToken` and a `loading` flag. Errors and messages
 * reach screens through `dispatch(...).unwrap()`, not the store.
 */

import { createSlice } from '@reduxjs/toolkit';
import CONFIG from '../config/Config.config';
import { apiThunk, callThunk } from '../util/ApiThunk.util';
import { request } from '../util/Request.util';

// Not under `auth/`: the launch check must not put the auth buttons into loading.
export const validateSession = apiThunk(
  'session/validate',
  '/user/get-profile',
  'GET',
);
export const registerUser = apiThunk('auth/register', '/auth/register');
export const loginUser = apiThunk('auth/login', '/auth/login');
// Uploads an ID photo and a video, so it may take far longer than other requests.
export const appealRecovery = callThunk('auth/appealRecovery', body =>
  request('/auth/recovery-appeal', 'POST', body, CONFIG.APPEAL_TIMEOUT),
);
export const logoutUser = apiThunk('auth/logout', '/auth/logout');
export const sendEmailVerification = apiThunk(
  'auth/sendEmailVerification',
  '/auth/email-verification/send',
);
export const verifyEmail = apiThunk(
  'auth/verifyEmail',
  '/auth/email-verification/verify',
);
export const changePassword = apiThunk(
  'auth/changePassword',
  '/auth/change-password',
  'PATCH',
);
export const forgotPassword = apiThunk(
  'auth/forgotPassword',
  '/auth/forgot-password',
);
export const verifyResetOtp = apiThunk(
  'auth/verifyResetOtp',
  '/auth/verify-reset-otp',
);

export const updateProfile = apiThunk(
  'auth/updateProfile',
  '/user/update-profile',
  'PATCH',
);
export const deleteAccount = apiThunk(
  'auth/deleteAccount',
  '/user/delete-profile',
  'DELETE',
);

const sendReset = apiThunk('auth/resetPassword', '/auth/reset-password');
export const resetPassword = body => (dispatch, getState) =>
  dispatch(sendReset({ ...body, resetToken: getState().auth.resetToken }));

const initialState = { user: null, resetToken: null, loading: false };

const setUser = (state, { payload }) => {
  state.user = payload.user;
};
const signOut = () => initialState;
const isAuth = action => action.type.startsWith('auth/');

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(loginUser.fulfilled, setUser)
      .addCase(updateProfile.fulfilled, setUser)
      .addCase(deleteAccount.fulfilled, signOut)
      .addCase(validateSession.fulfilled, setUser)
      // Only the server saying "no" signs the user out; being offline does not.
      .addCase(validateSession.rejected, (state, { payload }) => {
        if (payload?.status === 401 || payload?.status === 403) {
          state.user = null;
        }
      })
      .addCase(verifyEmail.fulfilled, state => {
        if (state.user) state.user.isEmailVerified = true;
      })
      .addCase(verifyResetOtp.fulfilled, (state, { payload }) => {
        state.resetToken = payload.resetToken;
      })
      .addCase(sendReset.fulfilled, state => {
        state.resetToken = null;
      })
      // Sign out locally even when the server call fails.
      .addCase(logoutUser.fulfilled, signOut)
      .addCase(logoutUser.rejected, signOut)
      .addMatcher(isAuth, (state, { type }) => {
        state.loading = type.endsWith('/pending');
      });
  },
});

export const selectUser = state => state.auth.user;
export const selectIsAuthenticated = state => Boolean(state.auth.user);
export const selectAuthLoading = state => state.auth.loading;

export default authSlice.reducer;
