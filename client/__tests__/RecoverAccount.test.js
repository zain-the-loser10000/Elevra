import appReducer from '../src/redux/slices/App.slice';
import { loginUser } from '../src/redux/slices/Auth.slice';
import { request } from '../src/redux/util/Request.util';

const refusal = {
  message: 'This account was deleted.',
  code: 'ACCOUNT_DELETED',
  recoverUntil: '2999-01-01T00:00:00.000Z',
  recoverAt: '2999-01-02T00:00:00.000Z',
};

test('a refusal keeps what the app needs to offer recovery', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status: 403,
    json: async () => refusal,
  });
  const { code, recoverUntil, recoverAt } = refusal;
  await expect(request('/auth/login', 'POST', {})).rejects.toMatchObject({
    code,
    recoverUntil,
    recoverAt,
  });
});

test('the device remembers a deleted account until it logs in', () => {
  const body = { email: 'a@b.co', password: 'secret' };
  const deleted = appReducer(
    undefined,
    loginUser.rejected(null, 'id', body, refusal),
  );
  expect(deleted.deletedAccount).toEqual({
    email: body.email,
    recoverUntil: refusal.recoverUntil,
    recoverAt: refusal.recoverAt,
  });
  expect(
    appReducer(deleted, loginUser.fulfilled({ user: {} }, 'id', body))
      .deletedAccount,
  ).toBeNull();
});
