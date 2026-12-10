/**
 * @file token.helper.js
 * @module helpers/tokenHelper
 * @description Random tokens, hashing and constant-time digest comparison.
 */

const crypto = require('crypto');

const generateSecureToken = (bytes = 32) => crypto.randomBytes(bytes).toString('hex');

const hashToken = (value) => crypto.createHash('sha256').update(value).digest('hex');

const equalHexDigests = (first, second) => {
  if (typeof first !== 'string' || typeof second !== 'string') return false;
  const left = Buffer.from(first, 'hex');
  const right = Buffer.from(second, 'hex');
  return left.length > 0 && left.length === right.length && crypto.timingSafeEqual(left, right);
};

module.exports = { generateSecureToken, hashToken, equalHexDigests };
