/**
 * @file Store.store.jsx
 * @module redux/store/Store
 * @description Redux store. Persisted to AsyncStorage: the signed-in `user` (the session itself
 * is an httpOnly cookie, re-checked on launch by useSession) and the app slice's flags.
 * Loading flags, messages and the one-time reset token stay in memory only.
 */

import { configureStore } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  FLUSH,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
  REHYDRATE,
  persistReducer,
  persistStore,
} from 'redux-persist';
import appReducer from '../slices/App.slice';
import authReducer from '../slices/Auth.slice';
import goalReducer from '../slices/Goal.slice';
import habitReducer from '../slices/Habit.slice';
import journalReducer from '../slices/Journal.slice';
import notificationReducer from '../slices/Notification.slice';
import todoReducer from '../slices/Todo.slice';

const persisted = (key, whitelist, reducer) =>
  persistReducer({ key, storage: AsyncStorage, whitelist }, reducer);

const store = configureStore({
  reducer: {
    auth: persisted('auth', ['user'], authReducer),
    app: persisted(
      'app',
      ['onboardingSeen', 'deletedAccount', 'guideFor'],
      appReducer,
    ),
    goal: goalReducer,
    habit: habitReducer,
    journal: journalReducer,
    notification: notificationReducer,
    todo: todoReducer,
  },
  devTools: __DEV__,
  middleware: getDefaultMiddleware =>
    getDefaultMiddleware({
      // redux-persist actions carry functions, which are not serializable.
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }),
});

export const persistor = persistStore(store);
export default store;
