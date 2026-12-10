/**
 * @file deep-freeze.helper.js
 * @module helpers/deepFreezeHelper
 * @description Recursively freezes objects and arrays so shared constants cannot be mutated at runtime.
 */

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};

module.exports = { deepFreeze };
