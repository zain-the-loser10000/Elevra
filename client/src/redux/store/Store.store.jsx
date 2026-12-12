/**
 * @file Store.store.jsx
 * @module redux/store/Store
 * @description Redux store. Persisted to AsyncStorage: the signed-in `user` (the session itself
 * is an httpOnly cookie, re-checked on launch by useSession) and the `onboardingSeen` flag.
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
import journalReducer from '../slices/Journal.slice';

const persisted = (key, whitelist, reducer) =>
  persistReducer({ key, storage: AsyncStorage, whitelist }, reducer);

const store = configureStore({
  reducer: {
    auth: persisted('auth', ['user'], authReducer),
    app: persisted('app', ['onboardingSeen'], appReducer),
    journal: journalReducer,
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
