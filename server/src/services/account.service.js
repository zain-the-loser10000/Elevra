/**
 * @file account.service.js
 * @module services/accountService
 * @description Deleting an account only marks it: everything stays for `RECOVERY_DAYS`, so the owner
 * can appeal to take it back. An approved appeal restores it after a wait; without one, the account
 * and all of its data are erased for good.
 */

const User = require('../models/user.schema');
const Goal = require('../models/goal.schema');
const Habit = require('../models/habit.schema');
const Todo = require('../models/todo.schema');
const Journal = require('../models/journal.schema');
const Notification = require('../models/notification.schema');
const Analytics = require('../models/analytic.schema');
const AppError = require('../errors/app-error');
const {
  RECOVERY_MS,
  RESTORE_WAIT_MS,
} = require('../constants/account.constant');
const { endedFields } = require('../helpers/subscription.helper');
const { stopBilling } = require('./billing-cancel.service');
const { revokeUserSessions } = require('./session.service');
const { clearAuthState } = require('./auth-state.service');
const { sendAccountRestoredEmail } = require('../utils/email.util');

const recoveryDeadline = (deletedAt) =>
  new Date(new Date(deletedAt).getTime() + RECOVERY_MS);

/** Billing stops first: a deleted account must never go on charging the card. */
const softDeleteAccount = async (userId) => {
  const { stopped, ended } = await stopBilling(userId);
  const deletedAt = new Date();
  const billing = ended
    ? endedFields(deletedAt)
    : stopped && { cancelAtPeriodEnd: true };
  const { matchedCount } = await User.updateOne(
    { _id: userId, deletedAt: null },
    { $set: { deletedAt, ...billing } }
  );
  if (!matchedCount) {
    throw new AppError('User not found or already deleted.', 404);
  }
  return { canceledPlan: stopped, recoverUntil: recoveryDeadline(deletedAt) };
};

/** Returns when the account will be restored. */
const approveAppeal = async (userId) => {
  const recoverAt = new Date(Date.now() + RESTORE_WAIT_MS);
  await User.updateOne(
    { _id: userId, deletedAt: { $type: 'date' }, recoverAt: null },
    { $set: { recoverAt } }
  );
  return recoverAt;
};

// Conditional, so an account that two callers reach at once is restored and mailed only once.
const restoreAccount = async ({ _id, email, fullName }) => {
  const { modifiedCount } = await User.updateOne(
    { _id, recoverAt: { $lte: new Date() } },
    { $set: { deletedAt: null, recoverAt: null } }
  );
  if (modifiedCount) await sendAccountRestoredEmail(email, fullName);
};

/** Restores every account whose approved appeal has waited long enough. */
const restoreApprovedAccounts = async () => {
  const users = await User.find({ recoverAt: { $lte: new Date() } })
    .select('email fullName')
    .lean();
  for (const user of users) await restoreAccount(user);
  return { restored: users.length };
};

// The user goes last, so a purge that fails part way is picked up again.
const purgeAccount = async ({ _id: userId, email }) => {
  await stopBilling(userId, { revoke: true });
  await Promise.all([
    Goal.deleteMany({ userId }),
    Habit.deleteMany({ userId }),
    Todo.deleteMany({ userId }),
    Journal.deleteMany({ userId }),
    Notification.deleteMany({ userId }),
    Analytics.deleteMany({ userId }),
    revokeUserSessions(userId),
    clearAuthState(email),
  ]);
  await User.deleteOne({ _id: userId });
};

/** Erases every account whose recovery window has closed. */
const purgeDeletedAccounts = async () => {
  const users = await User.find({
    deletedAt: { $lte: new Date(Date.now() - RECOVERY_MS) },
    recoverAt: null, // an approved appeal is never purged
  })
    .select('email')
    .lean();

  let purged = 0;
  for (const user of users) {
    try {
      await purgeAccount(user);
      purged++;
    } catch (error) {
      console.error(`❌ [Accounts] Purge of ${user._id} failed:`, error.message);
    }
  }
  if (users.length) {
    console.log(`🗑️ [Accounts] purged ${purged} of ${users.length}`);
  }
  return { purged };
};

module.exports = {
  recoveryDeadline,
  softDeleteAccount,
  approveAppeal,
  restoreAccount,
  restoreApprovedAccounts,
  purgeDeletedAccounts,
};
