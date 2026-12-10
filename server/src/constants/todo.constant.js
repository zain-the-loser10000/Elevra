/**
 * @file todo.constant.js
 * @module constants/todoConstant
 * @description Todo types and limits.
 */

const { deepFreeze } = require('../helpers/deep-freeze.helper');

const TODO_TYPES = { GOAL: 'GOAL', DAILY: 'DAILY' };

const TODO_LIMITS = { TITLE_MAX: 280, FREE_TRIAL_DAILY_TODOS: 3 };

module.exports = deepFreeze({
  TODO_TYPES,
  TODO_TYPE_VALUES: Object.values(TODO_TYPES),
  TODO_LIMITS,
});
