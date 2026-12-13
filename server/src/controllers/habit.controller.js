/**
 * @file habit.controller.js
 * @module controllers/habitController
 * @description Habit builder (Make/Break), Stop-Start-Continue daily tracking and habit CRUD.
 */

const Habit = require('../models/habit.schema');
const AppError = require('../errors/app-error');
const { generateHabitActionables } = require('../services/gemini.service');
const { assertCanCreate } = require('../services/creation-limit.service');
const {
  HABIT_CATEGORIES,
  HABIT_CATEGORY_VALUES,
  HABIT_TYPES,
  HABIT_TYPE_VALUES,
  HABIT_TEMPLATES,
  HABIT_TIMELINE_DAYS,
  HABIT_TIMELINES,
  WEEKDAYS,
  NOTIFICATION_SOUNDS,
  HABIT_STATUS,
  HABIT_STATUSES,
  HABIT_ACTIONS,
  HABIT_LIMITS,
} = require('../constants/habit.constant');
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
  startOfToday,
} = require('../helpers/validation.helper');

const HABIT_NOT_FOUND = 'Habit not found.';
const dayKey = (date) => new Date(date).toISOString().slice(0, 10);
const scoreOf = (log) =>
  Math.round(
    (HABIT_ACTIONS.filter(
      (action) => log[`is${action[0].toUpperCase()}${action.slice(1)}Completed`]
    ).length /
      HABIT_ACTIONS.length) *
      100
  );

/** True once every scheduled day, start to end, has all three actions done. */
const isFinished = ({ startDate, endDate, selectedDays, trackingLogs }) => {
  const full = new Set(
    trackingLogs
      .filter((log) => log.dailyScorePercentage === 100)
      .map((log) => dayKey(log.date))
  );
  for (let time = +startDate; time <= +endDate; time += DAY_MS) {
    const weekday = WEEKDAYS[(new Date(time).getUTCDay() + 6) % 7];
    if (selectedDays.includes(weekday) && !full.has(dayKey(time))) return false;
  }
  return true;
};

/* -------------------------------------------------------------------------- */
/* Input helpers                                                               */
/* -------------------------------------------------------------------------- */

const parseActionables = (input) => {
  if (!input || typeof input !== 'object') {
    throw badRequest(
      'The Stop-Start-Continue triad must be completely defined.'
    );
  }
  return Object.fromEntries(
    HABIT_ACTIONS.map((action) => [
      action,
      requireText(
        input[action],
        `The ${action} action`,
        HABIT_LIMITS.ACTIONABLE_MAX
      ),
    ])
  );
};

/** Number of days a timeline lasts; custom timelines need customDurationDays. */
const timelineDays = (timelineType, customDurationDays) => {
  if (timelineType !== 'custom') return HABIT_TIMELINE_DAYS[timelineType];
  const days = Number(customDurationDays);
  if (
    !Number.isInteger(days) ||
    days < 1 ||
    days > HABIT_LIMITS.MAX_CUSTOM_DAYS
  ) {
    throw badRequest(
      `Custom duration must be 1-${HABIT_LIMITS.MAX_CUSTOM_DAYS} days.`
    );
  }
  return days;
};

const endDateFor = (startDate, days) =>
  new Date(startDate.getTime() + (days - 1) * DAY_MS); // both ends count

const parseNotifications = (input = {}, current = {}) => {
  const out = {};
  if (input.isEveryDay !== undefined)
    out.isEveryDay = input.isEveryDay === true;
  if (input.times !== undefined)
    out.times = normalizeTimes(input.times, HABIT_LIMITS.MAX_REMINDERS);
  if (input.sound !== undefined)
    out.sound = requireEnum(input.sound, NOTIFICATION_SOUNDS, 'sound');
  return { ...current, ...out };
};

/* -------------------------------------------------------------------------- */
/* Handlers                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * @route  POST /api/v1/habit/generate-ai-habit-actionable
 */
exports.generateAiAssistedActionables = async (req, res, next) => {
  try {
    const title = requireText(req.body?.title, 'Title', HABIT_LIMITS.TITLE_MAX);
    const category = requireEnum(
      req.body?.category,
      HABIT_CATEGORY_VALUES,
      'category'
    );
    const habitType = requireEnum(
      req.body?.habitType,
      HABIT_TYPE_VALUES,
      'habit type'
    );

    const {
      stop,
      start,
      continue: keepGoing,
    } = await generateHabitActionables({
      title,
      category,
      habitType,
    });
    return res.status(200).json({
      success: true,
      message: 'Actionables generated successfully!',
      actionables: { stop, start, continue: keepGoing },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  POST /api/v1/habit/generate-new-habit
 */
exports.createHabit = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const body = req.body ?? {};

    const notifications = parseNotifications(body.notifications);
    const timelineType = requireEnum(
      body.timelineType,
      HABIT_TIMELINES,
      'timeline'
    );
    const days = timelineDays(timelineType, body.customDurationDays);
    const startDate = startOfToday();

    const habitData = {
      category: requireEnum(body.category, HABIT_CATEGORY_VALUES, 'category'),
      habitType: requireEnum(body.habitType, HABIT_TYPE_VALUES, 'habit type'),
      title: requireText(body.title, 'Title', HABIT_LIMITS.TITLE_MAX),
      whyFactor: optionalText(
        body.whyFactor,
        'Why factor',
        HABIT_LIMITS.WHY_MAX
      ),
      actionables: parseActionables(body.actionables),
      isCustomHabit: body.isCustomHabit === true,
      timelineType,
      startDate,
      endDate: endDateFor(startDate, days),
      // "Every day" reminders need no explicit weekday picks.
      selectedDays:
        notifications.isEveryDay && !body.selectedDays?.length
          ? [...WEEKDAYS]
          : requireDays(body.selectedDays, WEEKDAYS),
      notifications,
    };

    await assertCanCreate({
      userId,
      Model: Habit,
      dailyLimit: HABIT_LIMITS.FREE_TRIAL_DAILY_HABITS,
      noun: 'habits',
    });

    const newHabit = await Habit.create({ ...habitData, userId });
    return res.status(201).json({
      success: true,
      message: 'Habit generated successfully!',
      newHabit: newHabit.toObject(),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  GET /api/v1/habit/get-all-habits
 */
exports.getAllHabits = async (req, res, next) => {
  try {
    const habits = await Habit.find({ userId: req.user.userId })
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json({
      success: true,
      message: 'Habits retrieved successfully.',
      count: habits.length,
      allHabits: habits,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  PATCH /api/v1/habit/update-habit/:habitId
 * Partial update; changing the timeline moves the end date relative to the original start date.
 */
exports.updateHabit = async (req, res, next) => {
  try {
    const filter = ownedFilter(req, 'habitId');
    const body = req.body ?? {};
    const set = {};

    if (body.category !== undefined)
      set.category = requireEnum(
        body.category,
        HABIT_CATEGORY_VALUES,
        'category'
      );
    if (body.habitType !== undefined)
      set.habitType = requireEnum(
        body.habitType,
        HABIT_TYPE_VALUES,
        'habit type'
      );
    if (body.title !== undefined)
      set.title = requireText(body.title, 'Title', HABIT_LIMITS.TITLE_MAX);
    if (body.whyFactor !== undefined)
      set.whyFactor = optionalText(
        body.whyFactor,
        'Why factor',
        HABIT_LIMITS.WHY_MAX
      );
    if (body.status !== undefined)
      set.status = requireEnum(body.status, HABIT_STATUSES, 'status');
    if (body.isCustomHabit !== undefined)
      set.isCustomHabit = body.isCustomHabit === true;
    if (body.selectedDays !== undefined)
      set.selectedDays = requireDays(body.selectedDays, WEEKDAYS);

    if (body.actionables !== undefined) {
      for (const action of HABIT_ACTIONS) {
        if (body.actionables?.[action] !== undefined) {
          set[`actionables.${action}`] = requireText(
            body.actionables[action],
            `The ${action} action`,
            HABIT_LIMITS.ACTIONABLE_MAX
          );
        }
      }
    }

    if (body.notifications !== undefined) {
      for (const [key, value] of Object.entries(
        parseNotifications(body.notifications)
      )) {
        set[`notifications.${key}`] = value;
      }
    }

    if (
      body.timelineType !== undefined ||
      body.customDurationDays !== undefined
    ) {
      const current = await Habit.findOne(filter)
        .select('startDate timelineType status')
        .lean();
      if (!current) throw new AppError(HABIT_NOT_FOUND, 404);
      const timelineType =
        body.timelineType === undefined
          ? current.timelineType
          : requireEnum(body.timelineType, HABIT_TIMELINES, 'timeline');
      set.timelineType = timelineType;
      set.endDate = endDateFor(
        current.startDate,
        timelineDays(timelineType, body.customDurationDays)
      );
      // A finished habit given more time runs again.
      if (current.status === HABIT_STATUS.COMPLETED && !set.status)
        set.status = HABIT_STATUS.ACTIVE;
    }

    if (Object.keys(set).length === 0) throw badRequest('Nothing to update.');

    const updatedHabit = await Habit.findOneAndUpdate(
      filter,
      { $set: set },
      { returnDocument: 'after', runValidators: true, lean: true }
    );
    if (!updatedHabit) throw new AppError(HABIT_NOT_FOUND, 404);

    return res
      .status(200)
      .json({
        success: true,
        message: 'Habit updated successfully!',
        updatedHabit,
      });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  DELETE /api/v1/habit/delete-habit/:habitId
 */
exports.deleteHabit = async (req, res, next) => {
  try {
    const { deletedCount } = await Habit.deleteOne(ownedFilter(req, 'habitId'));
    if (deletedCount === 0) throw new AppError(HABIT_NOT_FOUND, 404);
    return res
      .status(200)
      .json({ success: true, message: 'Habit deleted successfully.' });
  } catch (error) {
    return next(error);
  }
};

/**
 * @route  PATCH /api/v1/habit/mark-actionable-complete/:habitId
 * @body   { actionKey: 'stop'|'start'|'continue', targetDate?: ISO date (default today) }
 * One-way: a ticked action cannot be unticked. Safe against double taps and concurrent requests.
 */
exports.toggleActionableCompletion = async (req, res, next) => {
  try {
    const filter = ownedFilter(req, 'habitId');
    const actionKey = requireEnum(
      req.body?.actionKey,
      HABIT_ACTIONS,
      'actionKey'
    );
    const flag = `is${actionKey[0].toUpperCase()}${actionKey.slice(1)}Completed`;

    const today = startOfToday();
    const date = req.body?.targetDate
      ? startOfUtcDay(req.body.targetDate)
      : today;
    if (Number.isNaN(date.getTime())) throw badRequest('Invalid target date.');
    if (date > today)
      throw badRequest('You cannot complete an action for a future day.');

    const habit = await Habit.findOne(filter)
      .select('startDate trackingLogs')
      .lean();
    if (!habit) throw new AppError(HABIT_NOT_FOUND, 404);
    if (date < startOfUtcDay(habit.startDate))
      throw badRequest('This day is before the habit started.');

    const existing = habit.trackingLogs.find(
      (log) => dayKey(log.date) === dayKey(date)
    );
    if (existing?.[flag]) {
      throw badRequest(
        `The '${actionKey}' action is already done and cannot be unchecked.`
      );
    }

    // Tick the flag on the day's log, creating the log when it is the first action that day.
    let ticked = false;
    if (existing) {
      ticked =
        (
          await Habit.updateOne(
            {
              ...filter,
              trackingLogs: { $elemMatch: { date, [flag]: { $ne: true } } },
            },
            { $set: { [`trackingLogs.$.${flag}`]: true } }
          )
        ).modifiedCount === 1;
    } else {
      ticked =
        (
          await Habit.updateOne(
            { ...filter, 'trackingLogs.date': { $ne: date } },
            { $push: { trackingLogs: { date, [flag]: true } } }
          )
        ).modifiedCount === 1;
    }
    if (!ticked)
      throw new AppError(
        'This action was just updated. Please refresh and try again.',
        409
      );

    // Score is derived from the stored flags, so concurrent ticks of different actions still add up.
    const { trackingLogs } = await Habit.findOne(filter, {
      trackingLogs: { $elemMatch: { date } },
    }).lean();
    const dailyScorePercentage = scoreOf(trackingLogs[0]);
    let updated = await Habit.findOneAndUpdate(
      { ...filter, 'trackingLogs.date': date },
      { $set: { 'trackingLogs.$.dailyScorePercentage': dailyScorePercentage } },
      { returnDocument: 'after', lean: true }
    );

    if (updated.status === HABIT_STATUS.ACTIVE && isFinished(updated)) {
      updated = await Habit.findOneAndUpdate(
        filter,
        { $set: { status: HABIT_STATUS.COMPLETED } },
        { returnDocument: 'after', lean: true }
      );
    }

    return res.status(200).json({
      success: true,
      message: `Successfully marked '${actionKey}' completed!`,
      dailyScorePercentage,
      currentDayLog: updated.trackingLogs.find(
        (log) => dayKey(log.date) === dayKey(date)
      ),
      habit: updated,
    });
  } catch (error) {
    return next(error);
  }
};

/** Static data, so it is built (and frozen) once at startup instead of on every request. */
const HABIT_CONSTANTS = Object.freeze({
  habitCategories: { ...HABIT_CATEGORIES, all: HABIT_CATEGORY_VALUES },
  types: { ...HABIT_TYPES, all: HABIT_TYPE_VALUES },
  templates: HABIT_TEMPLATES,
  timelines: HABIT_TIMELINES,
  weekdays: WEEKDAYS,
  notificationSounds: NOTIFICATION_SOUNDS,
  limits: {
    titleMax: HABIT_LIMITS.TITLE_MAX,
    whyMax: HABIT_LIMITS.WHY_MAX,
    maxReminders: HABIT_LIMITS.MAX_REMINDERS,
    maxCustomDays: HABIT_LIMITS.MAX_CUSTOM_DAYS,
  },
});

/**
 * @route  GET /api/v1/habit/get-habit-categories
 */
exports.getHabitsConstants = async (req, res, next) => {
  try {
    res.set('Cache-Control', 'private, max-age=3600');
    return res.status(200).json({
      success: true,
      message: 'Habit configuration constants retrieved successfully.',
      habitConstants: HABIT_CONSTANTS,
    });
  } catch (error) {
    return next(error);
  }
};
