/**
 * @format
 */

import React from 'react';
import { TextInput } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import store from '../src/redux/store/Store.store';
import Auth from '../src/screens/auth-screen/Auth';
import ForgotPassword from '../src/screens/auth-screen/ForgotPassword';
import ResetPassword from '../src/screens/auth-screen/ResetPassword';
import VerifyOtp from '../src/screens/auth-screen/VerifyOtp';
import { ToastProvider } from '../src/utilities/custom-components/toast/Toast.util';
import {
  validateEmail,
  validateNewPassword,
} from '../src/utilities/custom-components/validation/Validation.util';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const reply = (status, data) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(data),
  });

const navigation = {
  navigate: jest.fn(),
  replace: jest.fn(),
  popTo: jest.fn(),
  goBack: jest.fn(),
  addListener: jest.fn(() => jest.fn()),
};

let tree;

const render = async (Screen, params) => {
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <Provider store={store}>
        <SafeAreaProvider initialMetrics={metrics}>
          <ToastProvider>
            <Screen navigation={navigation} route={{ params }} />
          </ToastProvider>
        </SafeAreaProvider>
      </Provider>,
    );
  });
};

const field = label =>
  tree.root
    .findAllByType(TextInput)
    .find(node => node.props.accessibilityLabel === label);

const type = (label, text) =>
  ReactTestRenderer.act(() => field(label).props.onChangeText(text));

// The tab and the button share "Log in", so the role tells them apart.
const press = (label, role = 'button') =>
  ReactTestRenderer.act(async () => {
    await tree.root
      .findAll(
        node =>
          node.props.accessibilityLabel === label &&
          node.props.accessibilityRole === role &&
          typeof node.props.onPress === 'function',
      )[0]
      .props.onPress();
  });

// Runs timers and the promises they start (auto-submit, delayed navigation).
const wait = ms =>
  ReactTestRenderer.act(() => jest.advanceTimersByTimeAsync(ms));

const selectedTab = () =>
  tree.root.findAll(
    node =>
      node.props.accessibilityRole === 'tab' &&
      node.props.accessibilityState?.selected,
  )[0].props.accessibilityLabel;

const shows = text => JSON.stringify(tree.toJSON()).includes(text);

// The error a field is given: its old text stays drawn while it fades out.
const errorOf = label =>
  tree.root.findAll(node => node.props.label === label)[0].props.error;

const codeError = () =>
  tree.root.findAll(
    node => 'status' in node.props && 'attempt' in node.props,
  )[0].props.error;

const sentBody = () => JSON.parse(fetch.mock.calls.at(-1)[1].body);

beforeAll(() => jest.useFakeTimers());

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = jest.fn();
});

afterEach(() => ReactTestRenderer.act(() => tree?.unmount()));

test('email and password rules match the server', () => {
  expect(validateEmail('a@b.co')).toBe('');
  expect(validateEmail('a@b.c')).not.toBe('');
  expect(validateNewPassword('Abcdef1!')).toBe('');
  ['Abc1!', 'abcdef1!', 'ABCDEF1!', 'Abcdefg!', 'Abcdefg1'].forEach(password =>
    expect(validateNewPassword(password)).not.toBe(''),
  );
});

test('login shows what is missing and sends nothing', async () => {
  await render(Auth);
  await press('Log in');

  expect(shows('Please enter your email.')).toBe(true);
  expect(shows('Please enter your password.')).toBe(true);
  expect(fetch).not.toHaveBeenCalled();
});

test('login signs in and opens Main', async () => {
  await render(Auth);
  await type('Email address', '  a@b.com ');
  await type('Password', 'secret');
  fetch.mockReturnValueOnce(reply(200, { message: 'ok', user: {} }));
  await press('Log in');

  expect(sentBody()).toEqual({ email: 'a@b.com', password: 'secret' });
  expect(navigation.replace).toHaveBeenCalledWith('Main');
});

test('a refused login stays on the screen and shows the server message', async () => {
  await render(Auth);
  await type('Email address', 'a@b.com');
  await type('Password', 'wrong');
  fetch.mockReturnValueOnce(
    reply(401, { message: 'Invalid email or password.' }),
  );
  await press('Log in');

  expect(shows('Invalid email or password.')).toBe(true);
  expect(navigation.replace).not.toHaveBeenCalled();
});

test('sign up needs matching passwords and the terms, then returns to Log in', async () => {
  await render(Auth);
  expect(selectedTab()).toBe('Log in');
  await press('Sign up', 'tab');
  expect(selectedTab()).toBe('Sign up');

  await type('Full name', 'Sam Lee');
  await type('Email address', 'sam@b.com');
  await type('Password', 'Abcdef1!');
  await type('Confirm password', 'Abcdef1?');
  await press('Create account');

  expect(shows('Passwords do not match.')).toBe(true);
  expect(shows('Please accept the terms to continue.')).toBe(true);
  expect(fetch).not.toHaveBeenCalled();

  await type('Confirm password', 'Abcdef1!');
  await press('I accept the Terms & Conditions and Privacy Policy', 'checkbox');
  fetch.mockReturnValueOnce(reply(201, { message: 'Account created' }));
  await press('Create account');

  expect(sentBody()).toEqual({
    fullName: 'Sam Lee',
    email: 'sam@b.com',
    password: 'Abcdef1!',
    isTermCondition: true,
  });
  expect(selectedTab()).toBe('Log in');
  expect(field('Email address').props.value).toBe('sam@b.com');
  expect(field('Full name').props.value).toBe('');
});

test('switching tabs keeps the email and drops the old errors', async () => {
  await render(Auth);
  await type('Email address', 'a@b.com');
  await press('Log in');
  expect(errorOf('Password')).toBe('Please enter your password.');

  await press('Sign up', 'tab');
  expect(field('Email address').props.value).toBe('a@b.com');
  expect(errorOf('Password')).toBeFalsy();
});

test('forgot password opens with the email typed so far', async () => {
  await render(Auth);
  await type('Email address', ' a@b.com ');
  await press('Forgot password?');

  expect(navigation.navigate).toHaveBeenCalledWith('ForgotPassword', {
    email: 'a@b.com',
  });
});

test('a wrong code shows the server message and stays', async () => {
  await render(VerifyOtp, { email: 'a@b.com', expiresIn: 120 });
  fetch.mockReturnValueOnce(reply(400, { message: 'Invalid code.' }));
  await type('Verification code', 'aaaaaa');
  await wait(300);

  expect(codeError()).toBe('Invalid code.');
  expect(navigation.replace).not.toHaveBeenCalled();

  await type('Verification code', 'aaaaa');
  expect(codeError()).toBe('');
});

test('password reset: email, then code, then new password', async () => {
  await render(ForgotPassword, { email: 'a@b.com' });
  fetch.mockReturnValueOnce(reply(200, { message: 'sent', expiresIn: 120 }));
  await press('Send code');
  await wait(480);
  expect(navigation.navigate).toHaveBeenCalledWith('VerifyOtp', {
    email: 'a@b.com',
    expiresIn: 120,
  });
  await ReactTestRenderer.act(() => tree.unmount());

  // The sixth character sends the code by itself.
  await render(VerifyOtp, { email: 'a@b.com', expiresIn: 120 });
  fetch.mockReturnValueOnce(
    reply(200, { message: 'ok', resetToken: 'token-1' }),
  );
  await type('Verification code', ' aZ3-F9k7');
  await wait(300);
  expect(sentBody()).toEqual({ email: 'a@b.com', otp: 'aZ3F9k' });
  await wait(750);
  expect(navigation.replace).toHaveBeenCalledWith('ResetPassword', {
    email: 'a@b.com',
  });
  await ReactTestRenderer.act(() => tree.unmount());

  await render(ResetPassword, { email: 'a@b.com' });
  await type('New password', 'Abcdef1!');
  await type('Confirm password', 'Abcdef1!');
  fetch.mockReturnValueOnce(reply(200, { message: 'reset' }));
  await press('Reset password');
  await wait(650);
  expect(sentBody()).toEqual({
    email: 'a@b.com',
    newPassword: 'Abcdef1!',
    confirmPassword: 'Abcdef1!',
    resetToken: 'token-1',
  });
  expect(navigation.popTo).toHaveBeenCalledWith('AuthHome', {
    email: 'a@b.com',
  });
});
