/**
 * @file validation.helper.js
 * @module helpers/validationHelper
 * @description Request-input checks shared by the goal and habit controllers. All throw a 400 AppError.
 */

const { isValidObjectId } = require('mongoose');
const AppError = require('../errors/app-error');

const DAY_MS = 24 * 60 * 60 * 1000;
const TIME_PATTERN = /^(\d{1,2}):([0-5]\d)$/;

const badRequest = (message) => new AppError(message, 400);

const requireText = (value, field, max) => {
  if (typeof value !== 'string' || !value.trim())
    throw badRequest(`${field} is required.`);
  const text = value.trim();
  if (text.length > max)
    throw badRequest(`${field} must be at most ${max} characters.`);
  return text;
};

/** Trimmed text, or null when absent/empty. */
const optionalText = (value, field, max) =>
  value === undefined || value === null || value === ''
    ? null
    : requireText(value, field, max);

const requireEnum = (value, allowed, field) => {
  const normalized =
    typeof value === 'string' ? value.trim().toLowerCase() : value;
  if (!allowed.includes(normalized)) {
    throw badRequest(
      `Invalid ${field}. Must be one of: ${allowed.join(', ')}.`
    );
  }
  return normalized;
};

/** Unique, validated weekdays in the order of `weekdays` (Monday first). */
const requireDays = (input, weekdays) => {
  if (!Array.isArray(input) || input.length === 0)
    throw badRequest('Select at least one day.');
  const chosen = new Set(input.map((day) => requireEnum(day, weekdays, 'day')));
  return weekdays.filter((day) => chosen.has(day));
};

/** Unique, sorted, zero-padded "HH:MM" times. Accepts "9:05"; "24:00" (some phones) becomes "00:00". */
const normalizeTimes = (input, max) => {
  const list = input ?? [];
  if (!Array.isArray(list) || list.length > max) {
    throw badRequest(`Reminder times must be a list of at most ${max}.`);
  }
  const times = list.map((raw) => {
    const match = TIME_PATTERN.exec(String(raw).trim());
    const hour = match ? Number(match[1]) : NaN;
    if (!(hour >= 0 && hour <= 24))
      throw badRequest('Reminder times must use the HH:MM format.');
    return `${String(hour % 24).padStart(2, '0')}:${match[2]}`;
  });
  return [...new Set(times)].sort();
};

/** Mongo filter for a document with the :param id that the signed-in user owns. */
const ownedFilter = (req, param) => {
  const id = req.params[param];
  if (!isValidObjectId(id)) throw badRequest('Invalid id.');
  return { _id: id, userId: req.user.userId };
};

const startOfUtcDay = (date) => {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d;
};

const todayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: process.env.REMINDER_TIMEZONE || 'Asia/Karachi',
});

/** Today's date where the users are, stored like every date-only value: at UTC midnight. */
const startOfToday = () => new Date(todayFormat.format(new Date()));

module.exports = {
  DAY_MS,
  badRequest,
  requireText,
  optionalText,
  requireEnum,
  requireDays,
  normalizeTimes,
  ownedFilter,
  startOfUtcDay,
  startOfToday,
};
