/**
 * @file ApiThunk.util.jsx
 * @module redux/util/ApiThunk
 * @description One thunk per endpoint: the argument is the body, a failure is `{ message, status }`.
 */

import { createAsyncThunk } from '@reduxjs/toolkit';
import { request } from './Request.util';

export const apiThunk = (type, path, method = 'POST') =>
  createAsyncThunk(type, async (body, { rejectWithValue }) => {
    try {
      return await request(path, method, body);
    } catch (error) {
      return rejectWithValue(error);
    }
  });
