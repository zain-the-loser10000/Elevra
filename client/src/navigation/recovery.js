/**
 * @file recovery.js
 * @module navigation/recovery
 * @description Where a device whose account was deleted goes: the recovery screen, with log in
 * underneath. Use with `navigation.reset`.
 */

export const RECOVERY_RESET = {
  index: 0,
  routes: [
    {
      name: 'Auth',
      state: { routes: [{ name: 'AuthHome' }, { name: 'RecoverAccount' }] },
    },
  ],
};
