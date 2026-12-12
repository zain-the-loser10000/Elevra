/**
 * @file date.utils.js
 * @module utilities/custom-components/date-strip/utils
 * @description Local calendar days as 'YYYY-MM-DD', the form the server stores them under.
 */

const pad = value => String(value).padStart(2, '0');

export const toDay = date =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const fromDay = day => new Date(`${day}T00:00:00`);

export const addDays = (day, count) => {
  const date = fromDay(day);
  date.setDate(date.getDate() + count);
  return toDay(date);
};

/** The Sunday that starts the week of `day`. */
export const weekStart = day => addDays(day, -fromDay(day).getDay());
