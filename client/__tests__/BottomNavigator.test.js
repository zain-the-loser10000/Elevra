import React from 'react';
import { act, create } from 'react-test-renderer';
import { NavigationContainer } from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import store from '../src/redux/store/Store.store';
import { ToastProvider } from '../src/utilities/custom-components/toast/Toast.util';
import BottomNavigator from '../src/navigation/BottomNavigator';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

test('pressing a tab selects it', async () => {
  jest.useFakeTimers();
  global.fetch = jest.fn(() =>
    Promise.resolve({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          allGoals: [],
          allHabits: [],
          allTodos: [],
          allJournals: [],
          journalCategories: {
            dailyPrompts: {},
            weeklyPrompts: {},
            metadata: {},
          },
        }),
    }),
  );
  let tree;
  await act(async () => {
    tree = create(
      <Provider store={store}>
        <GestureHandlerRootView>
          <SafeAreaProvider initialMetrics={metrics}>
            <ToastProvider>
              <NavigationContainer>
                <BottomNavigator />
              </NavigationContainer>
            </ToastProvider>
          </SafeAreaProvider>
        </GestureHandlerRootView>
      </Provider>,
    );
  });
  const tab = label =>
    tree.root.find(
      n =>
        n.props.accessibilityRole === 'tab' &&
        n.props.onPress !== undefined &&
        n.props.accessibilityLabel === label,
    );
  expect(tab('Home').props.accessibilityState.selected).toBe(true);
  await act(async () => tab('Habits').props.onPress());
  await act(() => jest.advanceTimersByTimeAsync(500));
  expect(tab('Habits').props.accessibilityState.selected).toBe(true);
  expect(tab('Home').props.accessibilityState.selected).toBe(false);
  await act(async () => tree.unmount());
});
