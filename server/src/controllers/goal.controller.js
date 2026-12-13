/**
 * @file goal.controller.js
 * @module controller/goalController
 * @description Goal wizard, AI roadmap generation, task progress and goal CRUD.
 */

const { isValidObjectId, Types } = require('mongoose');
const Goal = require('../models/goal.schema');
const Todo = require('../models/todo.schema');
const AppError = require('../errors/app-error');
const {
  GOAL_CATEGORIES,
  GOAL_ENUM_VALUES,
  GOAL_TEMPLATES,
  TIMELINES,
  TIMELINE_TYPES,
  WEEKDAYS,
  DAILY_COMMITMENTS,
  LEGACY_COMMITMENTS,
  GOAL_STATUS,
  GOAL_LIMITS,
} = require('../constants/goal.constant');
const { assertCanCreate } = require('../services/creation-limit.service');
const {
  DAY_MS,
  badRequest,
  requireText,
  optionalText,
  requireEnum,
  requireDays,
  normalizeTimes,
  ownedFilter,
  startOfUtcDay,
} = require('../helpers/validation.helper');
const {
  generateAssistedDescription,
  generateActionableRoadmap,
} = require('../services/gemini.service');

const GOAL_NOT_FOUND = 'Goal not found.';

const ownedGoalFilter = (req) => ownedFilter(req, 'goalId');

/** Validates the settings that shape the roadmap. Fixed timelines are counted from `startDate`. */
const parsePlan = (body, startDate) => {
  const category = requireEnum(body.category, GOAL_ENUM_VALUES, 'category');
  const timelineType = requireEnum(
    body.timelineType,
    TIMELINE_TYPES,
    'timeline type'
  );

  const rawCommitment =
    typeof body.dailyCommitment === 'string' ? body.dailyCommitment : '';
  const dailyCommitment = requireEnum(
    LEGACY_COMMITMENTS[rawCommitment] || rawCommitment,
    DAILY_COMMITMENTS,
    'daily commitment'
  );

  const selectedDays = requireDays(body.selectedDays, WEEKDAYS);

  let endDate;
  if (timelineType === 'custom') {
    endDate = new Date(body.customEndDate);
    if (!body.customEndDate || Number.isNaN(endDate.getTime())) {
      throw badRequest('A valid end date is required for a custom timeline.');
    }
    if (startOfUtcDay(endDate) < startOfUtcDay(new Date())) {
      throw badRequest('The end date cannot be in the past.');
    }
  } else {
    const { days = 0, months = 0 } = TIMELINES[timelineType];
    endDate = new Date(startDate);
    endDate.setUTCMonth(
      endDate.getUTCMonth() + months,
      endDate.getUTCDate() + days
    );
  }

  return { category, timelineType, endDate, selectedDays, dailyCommitment };
};

/** Validates and normalizes the create-goal wizard body. */
const parseGoalInput = (body = {}) => {
  const startDate = new Date();
  return {
    ...parsePlan(body, startDate),
    title: requireText(body.title, 'Title', GOAL_LIMITS.TITLE_MAX),
    description: optionalText(
      body.description,
      'Description',
      GOAL_LIMITS.DESCRIPTION_MAX
    ),
    isAiAssistedDescription: body.isAiAssistedDescription === true,
    startDate,
    reminderTimes: normalizeTimes(
      body.reminderTimes,
      GOAL_LIMITS.MAX_REMINDERS
    ),
  };
};

/**
 * Lists every active-day session from today until the end date. Plans longer than
 * MAX_TASKS sessions are thinned out evenly so the whole timeline stays covered.
 */
const planSessions = ({ timelineType, startDate, endDate, selectedDays }) => {
  const first = startOfUtcDay(startDate);
  const last = startOfUtcDay(endDate);
  const horizonDays = Math.min(
    Math.round((last - first) / DAY_MS) + (timelineType === 'custom' ? 1 : 0), // custom end date is inclusive
    GOAL_LIMITS.MAX_CUSTOM_DAYS
  );
  const active = new Set(selectedDays);

  const all = [];
  for (let offset = 0; offset < horizonDays; offset++) {
    const date = new Date(first.getTime() + offset * DAY_MS);
    const weekday = WEEKDAYS[(date.getUTCDay() + 6) % 7]; // getUTCDay: 0 = Sunday
    if (active.has(weekday)) {
      all.push({ date, weekday, week: Math.floor(offset / 7) + 1 });
    }
  }

  const max = GOAL_LIMITS.MAX_TASKS;
  if (all.length <= max) return all;
  return Array.from(
    { length: max },
    (_, i) => all[Math.floor((i * all.length) / max)]
  );
};

const timelineLabel = ({ timelineType, endDate }) =>
  timelineType === 'custom'
    ? `until ${endDate.toISOString().slice(0, 10)}`
    : timelineType.replace('_', ' ');

const taskProgress = (goal) => {
  const totalTasks = goal.tasks.length;
  const completedTasks = goal.tasks.reduce(
    (n, t) => n + (t.isCompleted ? 1 : 0),
    0
  );
  return {
    totalTasks,
    completedTasks,
    goalStatus: goal.status,
    progressText: `${completedTasks}/${totalTasks} Tasks Completed`,
  };
};

/** One GOAL todo per task, on the date of its session. */
const createGoalTodos = (goal, tasks, sessions) =>
  Todo.insertMany(
    tasks.map((task, i) => ({
      userId: goal.userId,
      goalId: goal._id,
      taskId: task._id,
      todoType: 'GOAL',
      title: task.title,
      targetDate: sessions[i].date,
      originalTargetDate: sessions[i].date,
    }))
  );

/** Settings that change the roadmap; sending any of them may rebuild the open tasks. */
const PLAN_KEYS = [
  'category',
  'timelineType',
  'customEndDate',
  'selectedDays',
  'dailyCommitment',
];

const samePlan = (a, b) =>
  a.category === b.category &&
  a.timelineType === b.timelineType &&
  a.dailyCommitment === b.dailyCommitment &&
  a.selectedDays.join() === b.selectedDays.join() &&
  startOfUtcDay(a.endDate).getTime() === startOfUtcDay(b.endDate).getTime();

/* -------------------------------------------------------------------------- */
/* Handlers                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * @route  POST /api/v1/goal/generate-ai-description
 */
exports.generateAiDescription = async (req, res, next) => {
  try {
    const category = requireEnum(
      req.body?.category,
      GOAL_ENUM_VALUES,
      'category'
    );
    const title = requireText(req.body?.title, 'Title', GOAL_LIMITS.TITLE_MAX);

    const description = await generateAssistedDescription({ category, title });
    return res.status(200).json({
      success: true,
      message: 'Description generated successfully',
      description,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  POST /api/v1/goal/generate-new-goal
 * Creates the goal, its AI roadmap/tasks, and one GOAL todo per task on its session date.
 */
exports.generateNewGoal = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const input = parseGoalInput(req.body);

    const sessions = planSessions(input);
    if (sessions.length === 0) {
      throw badRequest('None of the selected days fall within this timeline.');
    }

    await assertCanCreate({
      userId,
      Model: Goal,
      dailyLimit: GOAL_LIMITS.FREE_TRIAL_DAILY_GOALS,
      noun: 'goals',
    });

    const { roadmapMarkdown, tasks } = await generateActionableRoadmap({
      ...input,
      timelineLabel: timelineLabel(input),
      sessions: sessions.map((s) => ({
        ...s,
        date: s.date.toISOString().slice(0, 10),
      })),
    });

    const goal = await Goal.create({
      ...input,
      userId,
      aiGeneratedRoadmap: roadmapMarkdown,
      tasks,
    });

    try {
      await createGoalTodos(goal, goal.tasks, sessions);
    } catch (todoError) {
      await Goal.deleteOne({ _id: goal._id }); // keep goal and todos in step
      throw todoError;
    }

    return res.status(201).json({
      success: true,
      message: 'Goal generated successfully!',
      newGoal: goal.toObject(),
      todosCount: tasks.length,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  PATCH /api/v1/goal/:goalId/task/:taskId
 * Sets one task's completion; the goal is completed exactly when all tasks are.
 */
exports.toggleTaskStatus = async (req, res, next) => {
  try {
    const filter = ownedGoalFilter(req);
    const { taskId } = req.params;
    const { isCompleted } = req.body ?? {};

    if (!isValidObjectId(taskId)) throw badRequest('Invalid task id.');
    if (typeof isCompleted !== 'boolean')
      throw badRequest('isCompleted must be true or false.');

    const goal = await Goal.findOneAndUpdate(
      { ...filter, 'tasks._id': taskId },
      { $set: { 'tasks.$.isCompleted': isCompleted } },
      { returnDocument: 'after', lean: true }
    );
    if (!goal) throw new AppError('Goal or task not found.', 404);

    // Mirror the change onto the matching todo (legacy todos without taskId match by title).
    const task = goal.tasks.find((t) => String(t._id) === taskId);
    await Todo.updateOne(
      {
        goalId: goal._id,
        userId: goal.userId,
        $or: [{ taskId }, { taskId: null, title: task.title }],
      },
      { $set: { isCompleted, completedAt: isCompleted ? new Date() : null } }
    );

    const allDone =
      goal.tasks.length > 0 && goal.tasks.every((t) => t.isCompleted);
    const status = allDone ? GOAL_STATUS.COMPLETED : GOAL_STATUS.ACTIVE;
    if (goal.status !== status) {
      await Goal.updateOne({ _id: goal._id }, { $set: { status } });
      goal.status = status;
    }

    return res.status(200).json({
      success: true,
      message: `Task marked as ${isCompleted ? 'completed' : 'incomplete'}.`,
      analytics: taskProgress(goal),
      goal,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  PATCH /api/v1/goal/mark-goal-completed/:goalId
 * Completes the goal, all of its tasks, and its open todos.
 */
exports.markGoalCompleted = async (req, res, next) => {
  try {
    const filter = ownedGoalFilter(req);

    const [goal] = await Promise.all([
      Goal.findOneAndUpdate(
        filter,
        {
          $set: {
            status: GOAL_STATUS.COMPLETED,
            'tasks.$[].isCompleted': true,
          },
        },
        { returnDocument: 'after', lean: true }
      ),
      Todo.updateMany(
        { goalId: filter._id, userId: filter.userId, isCompleted: false },
        { $set: { isCompleted: true, completedAt: new Date() } }
      ),
    ]);
    if (!goal) throw new AppError(GOAL_NOT_FOUND, 404);

    return res.status(200).json({
      success: true,
      message: 'Goal completed successfully!',
      analytics: taskProgress(goal),
      goal,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  GET /api/v1/goal/get-user-goals
 */
exports.getAllGoals = async (req, res, next) => {
  try {
    const goals = await Goal.find({ userId: req.user.userId })
      .sort({ createdAt: -1 })
      .select('-__v')
      .lean();

    return res.status(200).json({
      success: true,
      message: 'Goals retrieved successfully.',
      count: goals.length,
      allGoals: goals,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  PATCH /api/v1/goal/update-goal/:goalId
 * Any wizard field can change. A new plan (category, timeline, days or daily time) keeps the
 * finished tasks and replaces the open ones, and their todos, with a new AI roadmap from today.
 */
exports.updateGoal = async (req, res, next) => {
  try {
    const filter = ownedGoalFilter(req);
    const body = req.body ?? {};
    const goal = await Goal.findOne(filter).lean();
    if (!goal) throw new AppError(GOAL_NOT_FOUND, 404);

    const update = {};
    if (body.title !== undefined)
      update.title = requireText(body.title, 'Title', GOAL_LIMITS.TITLE_MAX);
    if (body.description !== undefined) {
      update.description = optionalText(
        body.description,
        'Description',
        GOAL_LIMITS.DESCRIPTION_MAX
      );
    }
    if (body.isAiAssistedDescription !== undefined)
      update.isAiAssistedDescription = body.isAiAssistedDescription === true;
    if (body.reminderTimes !== undefined) {
      update.reminderTimes = normalizeTimes(
        body.reminderTimes,
        GOAL_LIMITS.MAX_REMINDERS
      );
    }

    let plan = null;
    if (PLAN_KEYS.some((key) => body[key] !== undefined)) {
      plan = parsePlan(
        { ...goal, customEndDate: goal.endDate, ...body },
        goal.startDate
      );
      if (samePlan(plan, goal)) plan = null;
    }
    if (!plan && Object.keys(update).length === 0) {
      throw badRequest('Provide something to update.');
    }

    let added = [];
    if (plan) {
      const input = { ...goal, ...update, ...plan };
      const sessions = planSessions({ ...input, startDate: new Date() });
      if (sessions.length === 0) {
        throw badRequest(
          'None of the selected days fall within the rest of this timeline.'
        );
      }
      const { roadmapMarkdown, tasks } = await generateActionableRoadmap({
        ...input,
        timelineLabel: timelineLabel(input),
        sessions: sessions.map((s) => ({
          ...s,
          date: s.date.toISOString().slice(0, 10),
        })),
      });
      added = tasks.map((task) => ({ ...task, _id: new Types.ObjectId() }));
      Object.assign(update, plan, {
        status: GOAL_STATUS.ACTIVE,
        aiGeneratedRoadmap: roadmapMarkdown,
        tasks: [...goal.tasks.filter((t) => t.isCompleted), ...added],
      });
      await createGoalTodos(goal, added, sessions);
    }

    let updatedGoal = null;
    try {
      updatedGoal = await Goal.findOneAndUpdate(
        filter,
        { $set: update },
        { returnDocument: 'after', runValidators: true, lean: true }
      );
    } finally {
      // The goal was not saved: drop the todos made for its new tasks.
      if (!updatedGoal && added.length > 0) {
        await Todo.deleteMany({
          goalId: goal._id,
          taskId: { $in: added.map((t) => t._id) },
        });
      }
    }
    if (!updatedGoal) throw new AppError(GOAL_NOT_FOUND, 404);

    if (plan) {
      await Todo.deleteMany({
        goalId: goal._id,
        userId: goal.userId,
        isCompleted: false,
        taskId: { $nin: added.map((t) => t._id) },
      });
    }

    return res.status(200).json({
      success: true,
      message: plan
        ? 'Goal updated and its remaining steps planned again.'
        : 'Goal updated successfully.',
      updatedGoal,
      todosCount: added.length,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  DELETE /api/v1/goal/delete-goal/:goalId
 * Deletes the goal and every todo generated from it.
 */
exports.deleteGoal = async (req, res, next) => {
  try {
    const filter = ownedGoalFilter(req);

    const [{ deletedCount }] = await Promise.all([
      Goal.deleteOne(filter),
      Todo.deleteMany({ goalId: filter._id, userId: filter.userId }),
    ]);
    if (deletedCount === 0) throw new AppError(GOAL_NOT_FOUND, 404);

    return res
      .status(200)
      .json({ success: true, message: 'Goal deleted successfully!' });
  } catch (error) {
    return next(error);
  }
};

/** Static data, so it is built (and frozen) once at startup instead of on every request. */
const GOAL_CONSTANTS = Object.freeze({
  goalCategories: { ...GOAL_CATEGORIES, all: GOAL_ENUM_VALUES },
  goalTemplates: GOAL_TEMPLATES,
  timelineTypes: TIMELINE_TYPES,
  weekdays: WEEKDAYS,
  dailyCommitments: DAILY_COMMITMENTS,
  limits: {
    titleMax: GOAL_LIMITS.TITLE_MAX,
    descriptionMax: GOAL_LIMITS.DESCRIPTION_MAX,
    maxReminders: GOAL_LIMITS.MAX_REMINDERS,
  },
});

/**
 * @route  GET /api/v1/goal/get-goals-categories
 * Categories, templates, timelines, weekdays, commitments and input limits for the goal wizard.
 */
exports.getGoalConstants = async (req, res, next) => {
  try {
    res.set('Cache-Control', 'private, max-age=3600'); // rarely changes; the app may reuse it for an hour

    return res.status(200).json({
      success: true,
      message: 'Goal constants retrieved successfully.',
      goalConstants: GOAL_CONSTANTS,
    });
  } catch (error) {
    return next(error);
  }
};
