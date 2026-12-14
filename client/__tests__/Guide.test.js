import appReducer, {
  closeGuide,
  openGuide,
} from '../src/redux/slices/App.slice';
import { registerUser } from '../src/redux/slices/Auth.slice';

test('a new account is due the guide until it has been opened', () => {
  const state = appReducer(
    undefined,
    registerUser.fulfilled({}, 'id', { email: 'New@b.co' }),
  );
  expect(state.guideFor).toBe('new@b.co');
  const closed = appReducer(state, closeGuide());
  expect(closed.guideFor).toBeNull();
  expect(appReducer(closed, openGuide('New@b.co')).guideFor).toBe('new@b.co');
});
