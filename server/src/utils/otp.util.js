/**
 * @file otp.util.js
 * @module utils/otp.util
 * @description Cryptographically secure OTP generation (lifetime lives in config/auth.config).
 */

const crypto = require('crypto');

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

/** Largest byte value that maps onto ALPHABET without modulo bias (248 for 62 chars). */
const UNBIASED_LIMIT = 256 - (256 % ALPHABET.length);

/**
 * Generates a cryptographically secure, case-sensitive alphanumeric OTP.
 * Uses one random-bytes call per batch with rejection sampling, so every character is uniformly likely.
 *
 * @param {number} [length=6] Number of characters.
 * @returns {string} e.g. "aZ3F9k"
 */
const generateAlphanumericOTP = (length = 6) => {
  if (!Number.isInteger(length) || length < 1) {
    throw new RangeError('OTP length must be a positive integer.');
  }

  let otp = '';
  while (otp.length < length) {
    for (const byte of crypto.randomBytes(length)) {
      if (byte < UNBIASED_LIMIT) {
        otp += ALPHABET[byte % ALPHABET.length];
        if (otp.length === length) break;
      }
    }
  }
  return otp;
};

module.exports = { generateAlphanumericOTP };
