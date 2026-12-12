import store from '../src/redux/store/Store.store';
import {
  loginUser,
  logoutUser,
  validateSession,
  verifyResetOtp,
  resetPassword,
  selectIsAuthenticated,
} from '../src/redux/slices/Auth.slice';

const reply = (status, data) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(data),
  });

const user = { userId: '1', email: 'a@b.com' };

beforeEach(() => {
  global.fetch = jest.fn();
});

test('login stores the user and sends the session cookie', async () => {
  fetch.mockReturnValueOnce(reply(200, { message: 'ok', user }));
  await store.dispatch(loginUser({ email: 'a@b.com', password: 'x' }));

  expect(fetch.mock.calls[0][1].credentials).toBe('include');
  expect(store.getState().auth).toMatchObject({ user, loading: false });
  expect(selectIsAuthenticated(store.getState())).toBe(true);
});

test('logout clears the user', async () => {
  fetch.mockReturnValueOnce(reply(200, { message: 'bye' }));
  await store.dispatch(logoutUser());
  expect(store.getState().auth.user).toBeNull();
});

test('validateSession loads the user, or clears it without showing an error', async () => {
  fetch.mockReturnValueOnce(reply(200, { user }));
  await store.dispatch(validateSession());
  expect(store.getState().auth.user).toEqual(user);

  fetch.mockReturnValueOnce(
    reply(401, { message: 'Authentication required.' }),
  );
  const action = await store.dispatch(validateSession());
  expect(validateSession.rejected.match(action)).toBe(true);
  expect(store.getState().auth).toMatchObject({ user: null, loading: false });
});

test('validateSession keeps the user when the server is unreachable', async () => {
  fetch.mockReturnValueOnce(reply(200, { user }));
  await store.dispatch(validateSession());

  fetch.mockRejectedValueOnce(new TypeError('Network request failed'));
  await store.dispatch(validateSession());
  expect(store.getState().auth.user).toEqual(user);
});

test('failed login keeps the server message', async () => {
  fetch.mockReturnValueOnce(
    reply(401, { message: 'Invalid email or password.' }),
  );
  const { payload } = await store.dispatch(
    loginUser({ email: 'a@b.com', password: 'bad' }),
  );
  expect(payload).toEqual({
    message: 'Invalid email or password.',
    status: 401,
  });
});

test('reset flow carries the reset token and clears it afterwards', async () => {
  fetch.mockReturnValueOnce(reply(200, { resetToken: 'r1' }));
  await store.dispatch(verifyResetOtp({ email: 'a@b.com', otp: 'ABC123' }));
  fetch.mockReturnValueOnce(reply(200, { message: 'done' }));
  await store.dispatch(
    resetPassword({ email: 'a@b.com', newPassword: 'N', confirmPassword: 'N' }),
  );
  expect(JSON.parse(fetch.mock.calls[1][1].body).resetToken).toBe('r1');
  expect(store.getState().auth.resetToken).toBeNull();
});
