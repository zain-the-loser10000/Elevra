/**
 * @file journal.constants.js
 * @module constants/journalConstant
 * @description Journal types, reflection prompts and limits for daily and weekly entries.
 */

const { deepFreeze } = require('../helpers/deep-freeze.helper');

const JOURNAL_TYPES = { DAILY: 'DAILY', WEEKLY: 'WEEKLY' };

const DAILY_PROMPTS = {
  MOOD: 'My mood today...',
  MEMORABLE_MOMENT: "I'll remember this day by...",
  CHALLENGES: 'Challenges I am facing...',
};

const WEEKLY_PROMPTS = {
  BIG_WINS: 'What were the big wins?',
  WHAT_COULD_BE_BETTER: 'What could be better?',
  DID_YOU_GROW: 'Did you grow?',
  CHALLENGES: 'Challenges I am facing...', // Shared with daily entries
};

/** Text fields each type requires (challenges is shared). */
const JOURNAL_FIELDS = {
  DAILY: ['mood', 'memorableMoment', 'challenges'],
  WEEKLY: ['bigWins', 'whatCouldBeBetter', 'didYouGrow', 'challenges'],
};

const JOURNAL_LIMITS = { FIELD_MAX: 150 };

module.exports = deepFreeze({
  JOURNAL_TYPES,
  JOURNAL_TYPE_VALUES: Object.values(JOURNAL_TYPES),
  DAILY_PROMPTS,
  WEEKLY_PROMPTS,
  JOURNAL_FIELDS,
  JOURNAL_LIMITS,
});
