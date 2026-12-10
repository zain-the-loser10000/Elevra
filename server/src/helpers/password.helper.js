/**
 * @file password.helper.js
 * @module helpers/passwordHelper
 * @description Password strength rules, hashing and verification.
 */

const bcrypt = require('bcrypt');
const AppError = require('../errors/app-error');

const SALT_ROUNDS = 12;

/** Same rule as the app: 8+ characters with upper, lower, number and symbol (64 max: bcrypt reads 72 bytes). */
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,64}$/;

const assertPasswordStrength = (password, field = 'Password') => {
  if (typeof password !== 'string' || !PASSWORD_REGEX.test(password)) {
    throw new AppError(
      `${field} must be 8-64 characters and include an uppercase letter, a lowercase letter, a number and a symbol.`,
      400
    );
  }
};

const hashPassword = (password) => bcrypt.hash(password, SALT_ROUNDS);

const comparePassword = async (plain, hashed) =>
  typeof plain === 'string' && typeof hashed === 'string' && plain.length > 0 && hashed.length > 0
    ? bcrypt.compare(plain, hashed)
    : false;

/** Hashes a new password, refusing one equal to the current password. */
const hashDifferentPassword = async (password, currentHash) => {
  if (await comparePassword(password, currentHash)) {
    throw new AppError('Your new password must be different from your current password.', 400);
  }
  return hashPassword(password);
};

module.exports = { assertPasswordStrength, hashPassword, comparePassword, hashDifferentPassword };
