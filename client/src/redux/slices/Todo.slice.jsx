/**
 * @file Todo.slice.jsx
 * @module redux/slices/Todo
 * @description The signed-in user's todos: their own daily tasks and the steps of their goals
 * (GOAL todos, written with the goal). Not persisted, and emptied whenever the account changes.
 */

import { createSlice, isAnyOf } from '@reduxjs/toolkit';
import { apiThunk, callThunk } from '../util/ApiThunk.util';
import { request } from '../util/Request.util';
import { deleteAccount, loginUser, logoutUser } from './Auth.slice';

export const loadTodos = apiThunk('todo/load', '/todo/get-all-todos', 'GET');
export const addTodo = apiThunk('todo/add', '/todo/create-todo');
export const toggleTodo = callThunk('todo/toggle', ({ id, isCompleted }) =>
  request(`/todo/toggle-todo-complete/${id}`, 'PATCH', { isCompleted }),
);
export const removeTodo = callThunk('todo/remove', id =>
  request(`/todo/delete-todo/${id}`, 'DELETE'),
);

/** True when no step of the goal is left open; the server then completes the goal. */
export const goalDone = (list, goalId) =>
  list.every(todo => todo.goalId !== goalId || todo.isCompleted);

const initialState = { list: [], status: 'loading' };

// The tick shows at once; a refusal puts it back.
const setDone = (state, { id }, isCompleted) => {
  const todo = state.list.find(item => item._id === id);
  if (todo) todo.isCompleted = isCompleted;
};

const todoSlice = createSlice({
  name: 'todo',
  initialState,
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(loadTodos.pending, state => {
        if (state.status === 'error') state.status = 'loading';
      })
      .addCase(loadTodos.rejected, state => {
        if (state.status !== 'ready') state.status = 'error';
      })
      .addCase(loadTodos.fulfilled, (state, { payload }) => {
        state.status = 'ready';
        state.list = payload.allTodos;
      })
      .addCase(addTodo.fulfilled, (state, { payload }) => {
        state.list.push(payload.newTodo);
      })
      .addCase(toggleTodo.pending, (state, { meta }) => {
        setDone(state, meta.arg, meta.arg.isCompleted);
      })
      .addCase(toggleTodo.rejected, (state, { meta }) => {
        setDone(state, meta.arg, !meta.arg.isCompleted);
      })
      .addCase(removeTodo.fulfilled, (state, { meta }) => {
        state.list = state.list.filter(todo => todo._id !== meta.arg);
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

export default todoSlice.reducer;
