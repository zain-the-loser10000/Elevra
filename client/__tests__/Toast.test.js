import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Text } from 'react-native';
import {
  ToastProvider,
  useToast,
} from '../src/utilities/custom-components/toast/Toast.util';

jest.useFakeTimers();

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

let toast;
const Probe = () => {
  toast = useToast();
  return null;
};

test('shows the message of the latest toast', async () => {
  let tree;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <SafeAreaProvider initialMetrics={metrics}>
        <ToastProvider>
          <Probe />
        </ToastProvider>
      </SafeAreaProvider>,
    );
  });
  const texts = () =>
    tree.root.findAllByType(Text).map(node => node.props.children);

  expect(texts()).toEqual([]);

  await ReactTestRenderer.act(() => toast.success('Welcome back!'));
  expect(texts()).toEqual(['Welcome back!']);

  await ReactTestRenderer.act(() => toast.error('Invalid password.'));
  expect(texts()).toEqual(['Invalid password.']);

  await ReactTestRenderer.act(() => tree.unmount());
});
