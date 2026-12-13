/**
 * @file text.utils.js
 * @module utilities/text
 * @description Server values made readable: 'NEEDS_ATTENTION' -> 'Needs attention'.
 */

export const words = value => {
  const text = String(value ?? '')
    .replace(/_/g, ' ')
    .toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};
