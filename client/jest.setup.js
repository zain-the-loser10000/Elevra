/* eslint-env jest */
require('react-native-gesture-handler/jestSetup');
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest'),
);
// No Firebase app in tests, so the reminder hooks stay idle.
jest.mock('@react-native-firebase/app', () => ({ getApps: () => [] }));
jest.mock('@react-native-firebase/messaging', () => ({}));
// Play Billing is native only.
jest.mock('react-native-iap', () => ({}));
// The camera is native only.
jest.mock('react-native-vision-camera', () => ({}));
