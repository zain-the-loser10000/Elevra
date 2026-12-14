/**
 * @file App.jsx
 * @module App
 * @description Application root: Redux store (restored from storage), safe area, toasts,
 * celebrations, push reminders, internet status and navigation.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import store, { persistor } from './src/redux/store/Store.store';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CelebrationProvider } from './src/utilities/custom-components/celebration/Celebration.util';
import { ToastProvider } from './src/utilities/custom-components/toast/Toast.util';
import AppNavigator from './src/navigation/AppNavigator';
import { useReminders } from './src/utilities/custom-hooks/custom-notifications/useNotifications.hook';
import { useNetworkToast } from './src/utilities/custom-hooks/custom-network/useNetworkToast.hook';

const Reminders = () => {
  useReminders();
  return null;
};

const NetworkStatus = () => {
  useNetworkToast();
  return null;
};

const App = () => (
  <GestureHandlerRootView style={styles.root}>
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <SafeAreaProvider>
          <ToastProvider>
            <CelebrationProvider>
              <Reminders />
              <NetworkStatus />
              <NavigationContainer>
                <AppNavigator />
              </NavigationContainer>
            </CelebrationProvider>
          </ToastProvider>
        </SafeAreaProvider>
      </PersistGate>
    </Provider>
  </GestureHandlerRootView>
);

export default App;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
