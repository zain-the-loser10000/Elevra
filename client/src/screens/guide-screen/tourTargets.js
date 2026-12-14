/**
 * @file tourTargets.js
 * @module screens/guide-screen/tourTargets
 * @description The views the tour can point at. A screen marks one with
 * `ref={tourTarget('key')}` (plus `collapsable={false}` on a plain View).
 */

export const targets = new Map();
const refs = new Map();

export const tourTarget = key => {
  if (!refs.has(key)) {
    refs.set(key, node =>
      node ? targets.set(key, node) : targets.delete(key),
    );
  }
  return refs.get(key);
};
