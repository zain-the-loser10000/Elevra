/**
 * @file analytics.scheduler.js
 * @description Analytical engine for extracting and merging telemetry streams from MongoDB with correct time windows.
 */

const cron = require('node-cron');
const Analytics = require('../models/analytic.schema');
const User = require('../models/user.schema');
const Goal = require('../models/goal.schema');
const Habit = require('../models/habit.schema');
const Journal = require('../models/journal.schema');
const Todo = require('../models/todo.schema');
const { GOAL_STATUS } = require('../constants/goal.constant');
const { HABIT_STATUS } = require('../constants/habit.constant');
const { hasAccess } = require('../helpers/subscription.helper');
const geminiService = require('../services/gemini.service');
const { RANGE_DAYS, RANGE_MODES } = require('../constants/analytic.constant');
const { getRedisClient, redisKeyPrefix } = require('../config/redis.config');

// ================================================================================
// 🔵 HELPER: Dynamic MongoDB Upsert Handler
// ================================================================================
const upsertSnapshot = async ({
  userId,
  rangeMode,
  analyticsType,
  windowStartDate,
  windowEndDate,
  computedAt,
  payloadData,
}) => {
  await Analytics.findOneAndUpdate(
    { userId, rangeMode, analyticsType },
    {
      userId,
      rangeMode,
      analyticsType,
      windowStartDate,
      windowEndDate,
      computedAt,
      data: payloadData,
    },
    { upsert: true, returnDocument: 'after' }
  );
};

// ================================================================================
// 🎯 GOALS: computed straight from the Goal collection for every range
// ================================================================================
const DAY_MS = 24 * 60 * 60 * 1000;
const GOAL_FIELDS =
  'title category status description timelineType selectedDays dailyCommitment startDate endDate tasks.isCompleted updatedAt';

const toDay = (date) =>
  date ? new Date(date).toISOString().slice(0, 10) : null;

const summarizeGoal = (goal) => {
  const total = goal.tasks?.length || 0;
  const completed = goal.tasks?.filter((t) => t.isCompleted).length || 0;
  return {
    id: String(goal._id),
    title: goal.title,
    category: goal.category,
    status: goal.status,
    description: goal.description?.slice(0, 150) || null,
    timeline: goal.timelineType,
    selectedDays: goal.selectedDays,
    dailyCommitment: goal.dailyCommitment,
    startDate: toDay(goal.startDate),
    endDate: toDay(goal.endDate),
    tasksTotal: total,
    tasksCompleted: completed,
    progress: total ? Math.round((completed / total) * 100) : 0,
    lastActivity: toDay(goal.updatedAt),
  };
};

/**
 * Builds the GOALS snapshot for one user and range. Covers active goals plus any goal
 * touched inside the window, and skips the Gemini call when nothing changed since the last snapshot.
 */
const processGoalsAnalytics = async (userId, rangeMode, now) => {
  const windowStart = new Date(now.getTime() - RANGE_DAYS[rangeMode] * DAY_MS);

  const last = await Analytics.findOne({
    userId,
    rangeMode,
    analyticsType: 'GOALS',
  })
    .select('computedAt')
    .lean();
  if (
    last &&
    !(await Goal.exists({ userId, updatedAt: { $gt: last.computedAt } }))
  )
    return;

  const goals = await Goal.find({
    userId,
    $or: [{ status: GOAL_STATUS.ACTIVE }, { updatedAt: { $gte: windowStart } }],
  })
    .select(GOAL_FIELDS)
    .lean();
  if (goals.length === 0) return;

  const goalsAnalytics = await geminiService.generateGoalsAnalytics({
    userId,
    operationalDataSummary: goals.map(summarizeGoal),
    rangeMode,
  });

  await upsertSnapshot({
    userId,
    rangeMode,
    analyticsType: 'GOALS',
    windowStartDate: windowStart,
    windowEndDate: now,
    computedAt: now,
    payloadData: {
      journals: null,
      todos: null,
      goals: goalsAnalytics,
      habits: null,
    },
  });
  console.log(
    `✅ [Goals] ${rangeMode} analytics saved for ${goals.length} goals (user: ${userId})`
  );
};

// ================================================================================
// ⚡ HABITS: computed straight from the Habit collection for every range
// ================================================================================
const HABIT_FIELDS =
  'title category habitType actionables selectedDays startDate endDate status trackingLogs updatedAt';

const isFullDay = (log) =>
  log.isStopCompleted && log.isStartCompleted && log.isContinueCompleted;

/** Consecutive fully-completed days ending today (or yesterday, if today is still open). */
const currentStreakOf = (logsByDay, now) => {
  let day = new Date(now);
  day.setUTCHours(0, 0, 0, 0);
  if (!logsByDay.has(toDay(day)) || !isFullDay(logsByDay.get(toDay(day)))) {
    day = new Date(day.getTime() - DAY_MS);
  }
  let streak = 0;
  while (logsByDay.has(toDay(day)) && isFullDay(logsByDay.get(toDay(day)))) {
    streak++;
    day = new Date(day.getTime() - DAY_MS);
  }
  return streak;
};

const longestStreakOf = (sortedLogs) => {
  let best = 0;
  let run = 0;
  let previous = null;
  for (const log of sortedLogs) {
    const time = new Date(log.date).getTime();
    run = isFullDay(log)
      ? previous !== null && time - previous === DAY_MS
        ? run + 1
        : 1
      : 0;
    previous = isFullDay(log) ? time : null;
    best = Math.max(best, run);
  }
  return best;
};

const summarizeHabit = (habit, windowStart, now) => {
  const allLogs = [...(habit.trackingLogs || [])].sort(
    (a, b) => new Date(a.date) - new Date(b.date)
  );
  const logs = allLogs.filter((log) => new Date(log.date) >= windowStart);
  const done = logs.reduce(
    (n, log) =>
      n +
      [
        log.isStopCompleted,
        log.isStartCompleted,
        log.isContinueCompleted,
      ].filter(Boolean).length,
    0
  );
  const completionRate = logs.length
    ? Math.round((done / (logs.length * 3)) * 100)
    : 0;
  const last = allLogs.at(-1);
  const daysSinceLastActivity = last
    ? Math.floor((now - new Date(last.date)) / DAY_MS)
    : null;

  let status = 'new';
  if (logs.length) {
    status =
      completionRate >= 80
        ? 'consistent'
        : completionRate >= 50
          ? 'building'
          : daysSinceLastActivity > 7
            ? 'stalled'
            : 'inconsistent';
  }

  const logsByDay = new Map(allLogs.map((log) => [toDay(log.date), log]));
  return {
    habitId: String(habit._id),
    title: habit.title,
    habitType: habit.habitType,
    category: habit.category,
    status,
    actionables: habit.actionables,
    completionRate,
    fullyCompletedDays: logs.filter(isFullDay).length,
    daysLogged: logs.length,
    currentStreak: currentStreakOf(logsByDay, now),
    longestStreak: longestStreakOf(allLogs),
    daysSinceLastActivity,
    lastActivity: last
      ? {
          date: toDay(last.date),
          stopCompleted: Boolean(last.isStopCompleted),
          startCompleted: Boolean(last.isStartCompleted),
          continueCompleted: Boolean(last.isContinueCompleted),
        }
      : null,
    selectedDays: habit.selectedDays,
    startDate: toDay(habit.startDate),
    endDate: toDay(habit.endDate),
  };
};

/**
 * Builds the HABITS snapshot for one user and range. Covers active habits plus any habit touched inside
 * the window, and skips the Gemini call when nothing changed since the last snapshot.
 */
const processHabitsAnalytics = async (userId, rangeMode, now) => {
  const windowStart = new Date(now.getTime() - RANGE_DAYS[rangeMode] * DAY_MS);

  const last = await Analytics.findOne({
    userId,
    rangeMode,
    analyticsType: 'HABITS',
  })
    .select('computedAt')
    .lean();
  if (
    last &&
    !(await Habit.exists({ userId, updatedAt: { $gt: last.computedAt } }))
  )
    return;

  const habits = await Habit.find({
    userId,
    $or: [
      { status: HABIT_STATUS.ACTIVE },
      { updatedAt: { $gte: windowStart } },
    ],
  })
    .select(HABIT_FIELDS)
    .lean();
  if (habits.length === 0) return;

  const habitsAnalytics = await geminiService.generateHabitsAnalytics({
    userId,
    habitsSummaryArray: habits.map((habit) =>
      summarizeHabit(habit, windowStart, now)
    ),
    rangeMode,
  });

  await upsertSnapshot({
    userId,
    rangeMode,
    analyticsType: 'HABITS',
    windowStartDate: windowStart,
    windowEndDate: now,
    computedAt: now,
    payloadData: {
      journals: null,
      todos: null,
      goals: null,
      habits: habitsAnalytics,
    },
  });
  console.log(
    `✅ [Habits] ${rangeMode} analytics saved for ${habits.length} habits (user: ${userId})`
  );
};

// ================================================================================
// 📖 JOURNALS: computed straight from the Journal collection for every range
// ================================================================================
const JOURNAL_FIELDS_SELECTED =
  'targetDate journalType mood memorableMoment challenges bigWins whatCouldBeBetter didYouGrow weekStart weekEnd updatedAt';

const summarizeJournal = (log) => ({
  date: toDay(log.targetDate),
  type: log.journalType,
  challenges: log.challenges,
  ...(log.journalType === 'DAILY'
    ? { mood: log.mood, memorableMoment: log.memorableMoment }
    : {
        weekRange: `${toDay(log.weekStart)} to ${toDay(log.weekEnd)}`,
        bigWins: log.bigWins,
        whatCouldBeBetter: log.whatCouldBeBetter,
        didYouGrow: log.didYouGrow,
      }),
});

/** Builds the JOURNALS snapshot; skips Gemini when no entry changed since the last snapshot. */
const processJournalsAnalytics = async (userId, rangeMode, now) => {
  const windowStart = new Date(now.getTime() - RANGE_DAYS[rangeMode] * DAY_MS);

  const last = await Analytics.findOne({
    userId,
    rangeMode,
    analyticsType: 'JOURNALS',
  })
    .select('computedAt')
    .lean();
  if (
    last &&
    !(await Journal.exists({ userId, updatedAt: { $gt: last.computedAt } }))
  )
    return;

  const entries = await Journal.find({
    userId,
    targetDate: { $gte: windowStart },
  })
    .select(JOURNAL_FIELDS_SELECTED)
    .sort({ targetDate: 1 })
    .lean();
  if (entries.length === 0) return;

  const journals = await geminiService.generateJournalAnalytics({
    userId,
    journalsDataArray: entries.map(summarizeJournal),
  });

  await upsertSnapshot({
    userId,
    rangeMode,
    analyticsType: 'JOURNALS',
    windowStartDate: windowStart,
    windowEndDate: now,
    computedAt: now,
    payloadData: { journals, todos: null, goals: null, habits: null },
  });
  console.log(
    `✅ [Journals] ${rangeMode} analytics saved for ${entries.length} entries (user: ${userId})`
  );
};

// ================================================================================
// ✅ TODOS: computed straight from the Todo collection for every range
// ================================================================================
const processTodosAnalytics = async (userId, rangeMode, now) => {
  const windowStart = new Date(now.getTime() - RANGE_DAYS[rangeMode] * DAY_MS);

  const last = await Analytics.findOne({
    userId,
    rangeMode,
    analyticsType: 'TODOS',
  })
    .select('computedAt')
    .lean();
  if (
    last &&
    !(await Todo.exists({ userId, updatedAt: { $gt: last.computedAt } }))
  )
    return;

  const todos = await Todo.find({
    userId,
    $or: [{ targetDate: { $gte: windowStart } }, { isCompleted: false }],
  })
    .select(
      'title todoType isCompleted rolloverCount targetDate originalTargetDate'
    )
    .lean();
  if (todos.length === 0) return;

  const byType = (type) => todos.filter((t) => t.todoType === type);
  const summary = {
    total: todos.length,
    completed: todos.filter((t) => t.isCompleted).length,
    byType: Object.fromEntries(
      ['DAILY', 'GOAL'].map((type) => {
        const list = byType(type);
        return [
          type,
          {
            total: list.length,
            completed: list.filter((t) => t.isCompleted).length,
          },
        ];
      })
    ),
    averageRollovers: +(
      todos.reduce((n, t) => n + (t.rolloverCount || 0), 0) / todos.length
    ).toFixed(2),
    // The tasks that slipped most are the ones worth diagnosing.
    mostPostponed: todos
      .filter((t) => !t.isCompleted && t.rolloverCount > 0)
      .sort((a, b) => b.rolloverCount - a.rolloverCount)
      .slice(0, 8)
      .map((t) => ({
        title: t.title,
        type: t.todoType,
        rollovers: t.rolloverCount,
      })),
  };

  const analytics = await geminiService.generateTodoAnalytics({
    userId,
    todosSummaryArray: summary,
    rangeMode,
  });

  await upsertSnapshot({
    userId,
    rangeMode,
    analyticsType: 'TODOS',
    windowStartDate: windowStart,
    windowEndDate: now,
    computedAt: now,
    payloadData: {
      journals: null,
      todos: analytics,
      goals: null,
      habits: null,
    },
  });
  console.log(
    `✅ [Todos] ${rangeMode} analytics saved for ${todos.length} todos (user: ${userId})`
  );
};

// ================================================================================
// 🔵 MAIN PIPELINE
// ================================================================================
const PIPELINES = [
  ['Goals', processGoalsAnalytics],
  ['Habits', processHabitsAnalytics],
  ['Journals', processJournalsAnalytics],
  ['Todos', processTodosAnalytics],
];
const DEFAULT_BUDGET_MS = 50_000;

/**
 * Refreshes the snapshots of every active user for one range. A user's pipelines skip Gemini when nothing
 * changed since their last snapshot, so re-running is cheap and a run cut short by `budgetMs` simply resumes
 * where it left off next time. A Redis lock stops overlapping runs from calling Gemini twice.
 *
 * @param {'biweekly'|'monthly'|'quarterly'} rangeMode
 * @param {{budgetMs?: number}} [options]
 * @returns {Promise<{skipped?: boolean, users: number, failed: number, timedOut: boolean}>}
 */
const runAnalyticsPipeline = async (
  rangeMode,
  { budgetMs = DEFAULT_BUDGET_MS } = {}
) => {
  if (!RANGE_MODES.includes(rangeMode))
    throw new Error(`Unknown analytics range: ${rangeMode}`);

  const redis = await getRedisClient().catch(() => null);
  const lockKey = `${redisKeyPrefix}:analytics-lock:${rangeMode}`;
  if (redis) {
    const locked = await redis
      .sendCommand(['SET', lockKey, '1', 'NX', 'PX', String(budgetMs + 15_000)])
      .catch(() => 'OK');
    if (locked !== 'OK')
      return { skipped: true, users: 0, failed: 0, timedOut: false };
  }

  const now = new Date();
  const deadline = Date.now() + budgetMs;
  const stats = { users: 0, failed: 0, timedOut: false };

  try {
    for await (const user of User.find({ isActive: true, deletedAt: null })
      .select('subscriptionPlan subscriptionStatus trialExpiresAt')
      .lean()
      .cursor()) {
      if (Date.now() > deadline) {
        stats.timedOut = true;
        break;
      }
      if (!hasAccess(user)) continue; // no AI spend once access has ended
      const { _id } = user;
      stats.users++;
      // Pipelines of one user are independent, so they run side by side; users go one at a time.
      const results = await Promise.allSettled(
        PIPELINES.map(([, run]) => run(_id, rangeMode, now))
      );
      results.forEach((result, i) => {
        if (result.status === 'fulfilled') return;
        stats.failed++;
        console.error(
          `🚨 ${PIPELINES[i][0]} ${rangeMode} analytics failed for user ${_id}:`,
          result.reason?.message
        );
      });
    }
  } finally {
    if (redis) await redis.sendCommand(['DEL', lockKey]).catch(() => {});
  }

  console.log(
    `🤖 [Analytics ${rangeMode}] users ${stats.users}, failed pipelines ${stats.failed}${stats.timedOut ? ' (time budget reached, resumes next run)' : ''}`
  );
  return stats;
};

// ================================================================================
// ⏰ LOCAL / LONG-RUNNING SERVERS (on Vercel, GET /api/v1/cron/analytics does this)
// ================================================================================
const initAnalyticsSchedulers = () => {
  const run = (range) => () =>
    runAnalyticsPipeline(range, { budgetMs: 60 * 60_000 }).catch((error) =>
      console.error(`🚨 ${range} analytics run failed:`, error.message)
    );

  cron.schedule('0 */12 * * *', run('biweekly'));
  cron.schedule('0 1 * * *', run('monthly'));
  cron.schedule('0 2 */2 * *', run('quarterly'));
  console.log(
    '🚀 [Analytics] Schedulers active: biweekly every 12h, monthly daily, quarterly every 2 days.'
  );
};

module.exports = { initAnalyticsSchedulers, runAnalyticsPipeline };
