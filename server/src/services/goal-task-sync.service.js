/**
 * @file goal-task-sync.service.js
 * @module services/goalTaskSyncService
 * @description Keeps a goal's checklist task in step with the GOAL todo generated for it.
 * Todos created before taskId existed are matched by title instead.
 */

const Goal = require('../models/goal.schema');
const { GOAL_STATUS } = require('../constants/goal.constant');

const taskMatcher = (todo) =>
  todo.taskId ? { 't._id': todo.taskId } : { 't.title': todo.title };

/** A goal is completed exactly when every task is; paused/abandoned goals are left alone. */
const refreshGoalStatus = async (goalId, userId) => {
  const goal = await Goal.findOne({ _id: goalId, userId })
    .select('status tasks.isCompleted')
    .lean();
  if (
    !goal ||
    ![GOAL_STATUS.ACTIVE, GOAL_STATUS.COMPLETED].includes(goal.status)
  )
    return;
  const status =
    goal.tasks.length > 0 && goal.tasks.every((t) => t.isCompleted)
      ? GOAL_STATUS.COMPLETED
      : GOAL_STATUS.ACTIVE;
  if (status !== goal.status)
    await Goal.updateOne({ _id: goalId }, { $set: { status } });
};

/**
 * Applies a todo's new title and/or completion to its goal task.
 * @param {object} todo The todo as it was BEFORE the change.
 * @param {{title?: string, isCompleted?: boolean}} changes
 */
exports.syncGoalTask = async (todo, { title, isCompleted }) => {
  if (!todo.goalId) return;
  const $set = {};
  if (title !== undefined) $set['tasks.$[t].title'] = title;
  if (isCompleted !== undefined) $set['tasks.$[t].isCompleted'] = isCompleted;
  if (Object.keys($set).length === 0) return;

  await Goal.updateOne(
    { _id: todo.goalId, userId: todo.userId },
    { $set },
    { arrayFilters: [taskMatcher(todo)] }
  );
  if (isCompleted !== undefined)
    await refreshGoalStatus(todo.goalId, todo.userId);
};

/** Removes the goal task of a deleted todo. */
exports.removeGoalTask = async (todo) => {
  if (!todo.goalId) return;
  await Goal.updateOne(
    { _id: todo.goalId, userId: todo.userId },
    {
      $pull: {
        tasks: todo.taskId ? { _id: todo.taskId } : { title: todo.title },
      },
    }
  );
  await refreshGoalStatus(todo.goalId, todo.userId);
};
