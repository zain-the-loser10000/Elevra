import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../src/redux/slices/Auth.slice';
import IdentityCheck from '../src/screens/auth-screen/IdentityCheck';
import GradientButton from '../src/utilities/custom-components/gradient-button/GradientButton.util';

const mockImage = {
  width: 3000,
  height: 2000,
  dispose: () => {},
  resizeAsync: jest.fn(async () => ({
    dispose: () => {},
    toEncodedImageDataAsync: async () => ({
      buffer: new Uint8Array([0xff, 0xd8, 0xff]).buffer,
    }),
  })),
};
const mockRecorder = {
  startRecording: jest.fn(async finished => {
    mockRecorder.finished = finished;
  }),
  stopRecording: jest.fn(async () => mockRecorder.finished('/cache/clip.mp4')),
  cancelRecording: jest.fn(async () => {}),
};
jest.mock('react-native-vision-camera', () => ({
  Camera: () => null,
  CommonResolutions: {},
  useCameraDevice: () => ({}),
  useCameraPermission: () => ({ hasPermission: true }),
  usePhotoOutput: () => ({
    capturePhoto: async () => ({
      dispose: () => {},
      toImageAsync: async () => mockImage,
    }),
  }),
  useVideoOutput: () => ({ createRecorder: async () => mockRecorder }),
}));
jest.mock('../src/native-modules/NativeCaptureFile', () => ({
  take: jest.fn(async () => 'dmlkZW8='),
  purge: jest.fn(),
}));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));
jest.mock('../src/utilities/custom-components/toast/Toast.util', () => ({
  useToast: () => ({ success: () => {}, error: () => {} }),
}));

test('ID photo and selfie video are captured and sent', async () => {
  jest.useFakeTimers();
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ message: 'ok', recoverAt: '2999-01-01' }),
  });
  const store = configureStore({ reducer: { auth: authReducer } });
  const navigation = { goBack: jest.fn() };
  const route = { params: { email: 'a@b.co', password: 'secret' } };
  let tree;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={store}>
        <IdentityCheck navigation={navigation} route={route} />
      </Provider>,
    );
  });
  const press = async title => {
    const button = tree.root.findByType(GradientButton.type);
    expect(button.props.title).toBe(title);
    await act(async () => {
      await button.props.onPress();
    });
  };

  await press('Take photo');
  expect(mockImage.resizeAsync).toHaveBeenCalledWith(1600, 1067);
  await press('Use this photo');
  await press('Record 5 seconds');
  await act(async () => {
    await jest.advanceTimersByTimeAsync(5000);
  });
  await press('Send for verification');

  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    email: 'a@b.co',
    password: 'secret',
    consent: true,
    idImage: '/9j/',
    selfieVideo: 'dmlkZW8=',
  });
  expect(navigation.goBack).toHaveBeenCalled();
  act(() => tree.unmount());
  jest.useRealTimers();
});
