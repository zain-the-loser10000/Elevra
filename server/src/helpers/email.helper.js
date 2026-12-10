/**
 * @file email.helper.js
 * @module helpers/emailHelper
 * @description Shared email normalization and validation.
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const EMAIL_MAX = 254;

const normalizeEmail = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');

const isValidEmail = (email) => email.length <= EMAIL_MAX && EMAIL_REGEX.test(email);

module.exports = { normalizeEmail, isValidEmail };
