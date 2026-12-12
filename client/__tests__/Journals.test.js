import React from 'react';
import { TextInput } from 'react-native';
import { act, create } from 'react-test-renderer';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import store from '../src/redux/store/Store.store';
import Journals from '../src/screens/journal-screens/Journals';
import {
  toDay,
  weekStart,
} from '../src/utilities/custom-components/date-strip/date.utils';
import { ToastProvider } from '../src/utilities/custom-components/toast/Toast.util';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const reply = data =>
  Promise.resolve({
    ok: true,
    status: 200,
    json: () => Promise.resolve(data),
  });
const today = toDay(new Date());
const journalCategories = {
  dailyPrompts: {
    MOOD: 'Server mood',
    MEMORABLE_MOMENT: 'Server moment',
    all: [],
  },
  weeklyPrompts: { BIG_WINS: 'Server wins', all: [] },
  metadata: { characterLimit: 90 },
};

test('a week starts on Sunday', () => {
  expect(weekStart('2026-12-16')).toBe('2026-12-13');
  expect(weekStart('2027-01-01')).toBe('2026-12-27');
});

test('asks the server prompts and locks the entry once saved', async () => {
  jest.useFakeTimers();
  global.fetch = jest.fn(url =>
    reply(
      url.endsWith('categories') ? { journalCategories } : { allJournals: [] },
    ),
  );
  let tree;
  await act(async () => {
    tree = create(
      <Provider store={store}>
        <SafeAreaProvider initialMetrics={metrics}>
          <ToastProvider>
            <Journals />
          </ToastProvider>
        </SafeAreaProvider>
      </Provider>,
    );
  });
  const inputs = () => tree.root.findAllByType(TextInput);
  expect(inputs().map(i => i.props.accessibilityLabel)).toEqual([
    'Server mood',
    'Server moment',
  ]);
  expect(inputs()[0].props.maxLength).toBe(90);

  await act(async () => inputs()[0].props.onChangeText('Happy'));
  await act(async () => inputs()[1].props.onChangeText('A walk'));
  const body = {
    journalType: 'DAILY',
    targetDate: today,
    mood: 'Happy',
    memorableMoment: 'A walk',
  };
  fetch.mockReturnValueOnce(
    reply({
      newJournal: { ...body, targetDate: `${today}T00:00:00.000Z` },
    }),
  );
  const save = tree.root.findAll(n => n.props.title === 'Save journal')[0];
  await act(async () => save.props.onPress());

  expect(JSON.parse(fetch.mock.calls[2][1].body)).toEqual(body);
  expect(inputs().map(i => i.props.editable)).toEqual([false, false]);
  expect(tree.root.findAll(n => n.props.title === 'Save journal')).toEqual([]);
  await act(async () => tree.unmount());
});
