import React from 'react';
import { act, create } from 'react-test-renderer';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import store from '../src/redux/store/Store.store';
import { loginUser } from '../src/redux/slices/Auth.slice';
import Profile from '../src/screens/profile-screens/Profile';
import EditProfile from '../src/screens/profile-screens/profile-subscreens/EditProfile';
import { ToastProvider } from '../src/utilities/custom-components/toast/Toast.util';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const user = { fullName: 'Sam Test', email: 'sam@example.test' };
const reply = data =>
  Promise.resolve({
    ok: true,
    status: 200,
    json: () => Promise.resolve(data),
  });

const render = async element => {
  let tree;
  await act(async () => {
    tree = create(
      <Provider store={store}>
        <SafeAreaProvider initialMetrics={metrics}>
          <ToastProvider>{element}</ToastProvider>
        </SafeAreaProvider>
      </Provider>,
    );
  });
  return tree;
};
const button = (tree, label) =>
  tree.root.find(
    n => n.props.accessibilityLabel === label && n.props.onPress !== undefined,
  );

beforeEach(async () => {
  jest.useFakeTimers();
  global.fetch = jest.fn(() => reply({ user }));
  await act(() => store.dispatch(loginUser({})));
});

test('a row opens its screen', async () => {
  const navigation = { navigate: jest.fn() };
  const tree = await render(<Profile navigation={navigation} />);
  await act(async () => button(tree, 'Edit profile').props.onPress());
  expect(navigation.navigate).toHaveBeenCalledWith('EditProfile');
  await act(async () => tree.unmount());
});

test('saving the profile updates the name and goes back', async () => {
  const navigation = { goBack: jest.fn() };
  const tree = await render(<EditProfile navigation={navigation} />);
  fetch.mockReturnValueOnce(reply({ user: { ...user, fullName: 'New Name' } }));
  await act(async () => button(tree, 'Save changes').props.onPress());
  expect(fetch.mock.calls[1][1].method).toBe('PATCH');
  expect(store.getState().auth.user.fullName).toBe('New Name');
  expect(navigation.goBack).toHaveBeenCalled();
  await act(async () => tree.unmount());
});

test('logging out asks first', async () => {
  const reset = jest.fn();
  const navigation = { getParent: () => ({ reset }) };
  const tree = await render(<Profile navigation={navigation} />);
  await act(async () => button(tree, 'Log out').props.onPress());
  expect(fetch).toHaveBeenCalledTimes(1);
  const confirm = tree.root.findAll(n => n.props.title === 'Log out')[0];
  await act(async () => confirm.props.onPress());
  expect(store.getState().auth.user).toBeNull();
  expect(reset).toHaveBeenCalled();
  await act(async () => tree.unmount());
});
