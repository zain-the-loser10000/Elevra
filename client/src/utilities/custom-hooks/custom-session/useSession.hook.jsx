/**
 * @file useSession.hook.jsx
 * @module utilities/custom-hooks/custom-session/useSession
 * @description Returns a function that resolves to true when the user is signed in.
 *
 * The session token is the server's httpOnly `accessToken` cookie: app code cannot read it, the
 * native cookie jar stores and resends it. So the server is asked whether it is still valid.
 * A 401/403 clears the stored user; if the server cannot be reached the stored user is kept.
 */

import { useCallback } from 'react';
import { useDispatch, useStore } from 'react-redux';
import { validateSession } from '../../../redux/slices/Auth.slice';

export const useSession = () => {
  const dispatch = useDispatch();
  const store = useStore();

  return useCallback(
    () =>
      dispatch(validateSession()).then(() =>
        Boolean(store.getState().auth.user),
      ),
    [dispatch, store],
  );
};
