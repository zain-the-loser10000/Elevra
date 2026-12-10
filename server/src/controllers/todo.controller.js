/**
 * @file todo.controller.js
 * @module controllers/todoController
 * @description Daily todos and goal-linked todos, with automatic rollover of unfinished tasks.
 */

const Todo = require('../models/todo.schema');
const Goal = require('../models/goal.schema');
const AppError = require('../errors/app-error');
const { assertCanCreate } = require('../services/creation-limit.service');
const {
  syncGoalTask,
  removeGoalTask,
} = require('../services/goal-task-sync.service');
const { TODO_TYPES, TODO_LIMITS } = require('../constants/todo.constant');
const {
  badRequest,
  requireText,
  ownedFilter,
  startOfUtcDay,
} = require('../helpers/validation.helper');

const TODO_NOT_FOUND = 'Target to-do item could not be found.';
const ownedTodoFilter = (req) => ownedFilter(req, 'todoId');

const parseDate = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime()))
    throw badRequest('Invalid target date provided.');
  return startOfUtcDay(date);
};

/**
 * Moves unfinished todos from past days to today, counting each day they slipped.
 * Idempotent, so it is safe from the nightly job and from a user opening their list.
 * @param {object} [scope] Extra filter, e.g. { userId }.
 */
const rolloverOverdueTodos = (scope = {}) =>
  Todo.updateMany(
    {
      ...scope,
      isCompleted: false,
      targetDate: { $lt: startOfUtcDay(new Date()) },
    },
    {
      $set: { targetDate: startOfUtcDay(new Date()) },
      $inc: { rolloverCount: 1 },
    }
  );

/**
 * @route  POST /api/v1/todo/create-todo
 */
exports.createTodo = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const body = req.body ?? {};

    const title = requireText(
      body.title,
      'Task description',
      TODO_LIMITS.TITLE_MAX
    );
    const isGoalTodo = body.todoType === TODO_TYPES.GOAL;
    const targetDate = body.targetDate
      ? parseDate(body.targetDate)
      : startOfUtcDay(new Date());

    if (isGoalTodo) {
      if (
        !body.goalId ||
        !(await Goal.exists({ _id: body.goalId, userId }).catch(() => null))
      ) {
        throw new AppError('Goal not found.', 404);
      }
    }

    await assertCanCreate({
      userId,
      Model: Todo,
      dailyLimit: isGoalTodo ? Infinity : TODO_LIMITS.FREE_TRIAL_DAILY_TODOS,
      countFilter: { todoType: TODO_TYPES.DAILY },
      noun: 'daily todos',
    });

    const newTodo = await Todo.create({
      userId,
      title,
      targetDate,
      originalTargetDate: targetDate,
      todoType: isGoalTodo ? TODO_TYPES.GOAL : TODO_TYPES.DAILY,
      goalId: isGoalTodo ? body.goalId : null,
      isRepeating: body.isRepeating === true,
    });

    return res.status(201).json({
      success: true,
      message: 'To-Do created successfully!',
      newTodo: newTodo.toObject(),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  GET /api/v1/todo/get-all-todos
 */
exports.getAllTodos = async (req, res, next) => {
  try {
    const { userId } = req.user;
    await rolloverOverdueTodos({ userId });

    const todos = await Todo.find({ userId })
      .sort({ targetDate: 1, createdAt: -1 })
      .lean();
    const allTodos = todos.map((todo) => ({
      ...todo,
      isOutstanding: !todo.isCompleted && todo.rolloverCount > 0,
    }));

    return res.status(200).json({
      success: true,
      message: 'Todos retrieved successfully.',
      count: allTodos.length,
      allTodos,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Applies a whitelisted change to a todo and mirrors title/completion onto its goal task.
 * Returns the updated todo.
 */
const applyChange = async (filter, changes) => {
  const set = { ...changes };
  if (changes.isCompleted !== undefined)
    set.completedAt = changes.isCompleted ? new Date() : null;

  const before = await Todo.findOneAndUpdate(
    filter,
    { $set: set },
    { returnDocument: 'before', runValidators: true, lean: true }
  );
  if (!before) throw new AppError(TODO_NOT_FOUND, 404);

  await syncGoalTask(before, {
    title: changes.title,
    isCompleted: changes.isCompleted,
  });
  return { ...before, ...set, updatedAt: new Date() };
};

/**
 * @route  PATCH /api/v1/todo/update-todo/:todoId
 * @body   Any of { title, isCompleted, targetDate, isRepeating }. The goal link cannot be changed.
 */
exports.updateTodo = async (req, res, next) => {
  try {
    const filter = ownedTodoFilter(req);
    const body = req.body ?? {};
    const changes = {};

    if (body.title !== undefined)
      changes.title = requireText(
        body.title,
        'Task description',
        TODO_LIMITS.TITLE_MAX
      );
    if (body.isRepeating !== undefined)
      changes.isRepeating = body.isRepeating === true;
    if (body.isCompleted !== undefined)
      changes.isCompleted = body.isCompleted === true;
    if (body.targetDate !== undefined)
      changes.targetDate = parseDate(body.targetDate);
    if (Object.keys(changes).length === 0)
      throw badRequest('Please provide at least one field to update.');

    const todo = await applyChange(filter, changes);
    return res
      .status(200)
      .json({
        success: true,
        message: 'Todo updated successfully.',
        todo,
        updatedTodo: todo,
      });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  PATCH /api/v1/todo/toggle-todo-complete/:todoId
 * @body   { isCompleted: boolean }
 */
exports.toggleTodoCompletion = async (req, res, next) => {
  try {
    const filter = ownedTodoFilter(req);
    if (typeof req.body?.isCompleted !== 'boolean') {
      throw badRequest('Please provide an isCompleted boolean status.');
    }

    const todo = await applyChange(filter, {
      isCompleted: req.body.isCompleted,
    });
    return res.status(200).json({
      success: true,
      message: `To-Do ${todo.isCompleted ? 'completed' : 'incomplete'} successfully.`,
      todo,
      updatedTodo: todo,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  DELETE /api/v1/todo/delete-todo/:todoId
 */
exports.deleteTodo = async (req, res, next) => {
  try {
    const deleted = await Todo.findOneAndDelete(ownedTodoFilter(req), {
      lean: true,
    });
    if (!deleted) throw new AppError(TODO_NOT_FOUND, 404);

    await removeGoalTask(deleted);
    return res
      .status(200)
      .json({ success: true, message: 'Todo deleted successfully!' });
  } catch (error) {
    return next(error);
  }
};

/** Nightly sweep over every user (users also roll over on demand when they open their list). */
exports.executeDailyTodoRollOver = async () => {
  try {
    const { modifiedCount } = await rolloverOverdueTodos();
    if (modifiedCount)
      console.log(
        `✅ Rollover: moved ${modifiedCount} outstanding todos to today.`
      );
  } catch (error) {
    console.error('💥 Todo rollover failed:', error.message);
  }
};
