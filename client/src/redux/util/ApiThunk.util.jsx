/**
 * @file ApiThunk.util.jsx
 * @module redux/util/ApiThunk
 * @description One thunk per endpoint: the argument is the body, a failure is `{ message, status }`.
 */

import { createAsyncThunk } from '@reduxjs/toolkit';
import { request } from './Request.util';

/** A thunk around `call(argument)`, rejecting with the request's `{ message, status }`. */
export const callThunk = (type, call) =>
  createAsyncThunk(type, async (arg, { rejectWithValue }) => {
    try {
      return await call(arg);
    } catch (error) {
      return rejectWithValue(error);
    }
  });

export const apiThunk = (type, path, method = 'POST') =>
  callThunk(type, body => request(path, method, body));
