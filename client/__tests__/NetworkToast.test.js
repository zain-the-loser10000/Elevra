import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import NetInfo from '@react-native-community/netinfo';
import { useToast } from '../src/utilities/custom-components/toast/Toast.util';
import { useNetworkToast } from '../src/utilities/custom-hooks/custom-network/useNetworkToast.hook';

jest.mock('../src/utilities/custom-components/toast/Toast.util', () => {
  const toast = { success: jest.fn(), error: jest.fn() };
  return { useToast: () => toast };
});

const Probe = () => {
  useNetworkToast();
  return null;
};

jest.useFakeTimers();

test('toasts once when the internet goes and once when it is back', async () => {
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(<Probe />);
  });
  const emit = NetInfo.addEventListener.mock.calls[0][0];
  const toast = useToast();
  const state = (isConnected, isInternetReachable, wait = 1500) => {
    emit({ isConnected, isInternetReachable });
    jest.advanceTimersByTime(wait);
  };

  state(true, true);
  state(false, false, 500);
  state(true, true);
  expect(toast.success).not.toHaveBeenCalled();
  expect(toast.error).not.toHaveBeenCalled();
  state(false, false);
  state(false, false);
  expect(toast.error).toHaveBeenCalledTimes(1);
  state(true, null);
  expect(toast.success).not.toHaveBeenCalled();
  state(true, true);
  expect(toast.success).toHaveBeenCalledTimes(1);
});
