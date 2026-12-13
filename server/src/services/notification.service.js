/**
 * @file notification.service.js
 * @module services/notificationService
 * @description Background engine and direct routing modules for Firebase Cloud Messaging (FCM) with centralized error handling.
 */

const admin = require('firebase-admin');
const { getMessaging } = require('firebase-admin/messaging');
const cron = require('node-cron');
const Goal = require('../models/goal.schema');
const Habit = require('../models/habit.schema');
const Notification = require('../models/notification.schema');
const Todo = require('../models/todo.schema');
const User = require('../models/user.schema');
const AppError = require('../errors/app-error');
const { getRedisClient, redisKeyPrefix } = require('../config/redis.config');
const { GOAL_STATUS } = require('../constants/goal.constant');
const { HABIT_STATUS } = require('../constants/habit.constant');
const {
  SUBSCRIPTION_PLAN,
  SUBSCRIPTION_STATUS,
  PAID_PLANS,
  PAID_SUBSCRIPTION_STATUSES,
} = require('../constants/subscription.constant');

const DAY_MS = 24 * 60 * 60 * 1000;

// 🚀 Initialize Firebase Admin SDK Core Instance
try {
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  admin.initializeApp({ credential: admin.cert(serviceAccount) });
  console.log('✅ Firebase Admin Initialized via Env Variable.');
} catch (error) {
  console.error('❌ [Firebase Admin Initialization Error]:', error.message);
}

/** Reminder times are entered in this timezone (all users share it until per-user timezones exist). */
const REMINDER_TIMEZONE = process.env.REMINDER_TIMEZONE || 'Asia/Karachi';

const localClock = new Intl.DateTimeFormat('en-US', {
  timeZone: REMINDER_TIMEZONE,
  weekday: 'long',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Local calendar slot for an instant: { day: 'monday', date: 'YYYY-MM-DD', time: 'HH:MM' }. */
const localSlot = (instant) => {
  const p = Object.fromEntries(
    localClock.formatToParts(instant).map((x) => [x.type, x.value])
  );
  return {
    day: p.weekday.toLowerCase(),
    date: `${p.year}-${p.month}-${p.day}`,
    time: `${p.hour}:${p.minute}`,
  };
};

/** UTC instant of local midnight for the day containing `instant`. */
const startOfLocalDay = (instant) => {
  const { date, time } = localSlot(instant);
  const offsetMs =
    Date.parse(`${date}T${time}:00Z`) - Math.floor(instant / 60000) * 60000;
  return new Date(Date.parse(`${date}T00:00:00Z`) - offsetMs);
};

const getCurrentDayName = () => localSlot(new Date()).day;
const getCurrentTimeFormatted = () => localSlot(new Date()).time;

/** Keeps delivered pushes for the app's list. A failure here never undoes a send. */
const record = async (messages) => {
  if (messages.length === 0) return;
  try {
    await Notification.insertMany(
      messages.map(({ topic, notification, data }) => ({
        userId: topic, // the topic is the user's id
        type: data.type,
        title: notification.title,
        body: notification.body,
        goalId: data.goalId,
        habitId: data.habitId,
      }))
    );
  } catch (error) {
    console.error('❌ [Notifications] Not saved:', error.message);
  }
};

/**
 * @description Core Driver: Dispatches live payloads via Firebase Cloud Messaging (FCM) using User Topics
 */
const sendNotificationRaw = async (
  userId,
  title,
  body,
  dataPayload = {},
  androidChannelId = 'goal_reminders',
  soundName = null
) => {
  const normalizedData = {};
  Object.keys(dataPayload).forEach((key) => {
    normalizedData[key] = String(dataPayload[key]);
  });

  normalizedData.androidChannelId = androidChannelId;

  // ✅ Map sound names to actual filenames
  const soundMap = {
    toing: 'toing',
    ting_tong_ting: 'ting_tong_ting',
    ting_tong: 'ting_tong',
    ding: 'ding',
    silent: null,
    default: 'default',
  };

  // Get the actual sound name (without extension for Android)
  let androidSound = soundMap[soundName] || 'default';

  // For iOS, we need the full filename with extension
  let iosSound =
    soundName && soundName !== 'silent' && soundName !== 'default'
      ? `${soundName}.mp3`
      : 'default'; // 'default' is the iOS system sound; there is no default.mp3

  const message = {
    topic: String(userId),
    notification: {
      title: title,
      body: body,
    },
    data: normalizedData,
    android: {
      priority: 'high',
      notification: {
        channelId: androidChannelId,
        sound: androidSound, // Android uses just the name without extension
      },
    },
    apns: {
      payload: {
        aps: {
          badge: 1,
          sound: iosSound, // iOS uses the full filename with extension
        },
      },
    },
  };

  try {
    const messageId = await getMessaging().send(message);
    await record([message]);
    return { success: true, id: messageId };
  } catch (error) {
    console.error('❌ FCM Error Details:', error.message);
    throw new AppError(`FCM Gateway Exception: ${error.message}`, 500);
  }
};

/* -------------------------------------------------------------------------- */
/* Goal reminders                                                              */
/* -------------------------------------------------------------------------- */

/** A late tick still delivers reminders due in the last few minutes (needs Redis for de-duplication). */
const REMINDER_LOOKBACK_MINUTES = 5;
/** A reminder delivered more than 30 minutes late is dropped by FCM instead of arriving stale. */
const REMINDER_TTL_SECONDS = 30 * 60;
const FCM_BATCH_SIZE = 500;
const GOAL_CHANNEL_ID = 'goal_reminders';

const truncate = (text, max) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

const buildGoalMessage = (goal, pendingTask, nowMs) => {
  const goalId = String(goal._id);
  const body = pendingTask
    ? `Today's step: ${truncate(pendingTask.title, 140)}`
    : goal.description
      ? `Remember your why: ${truncate(goal.description, 140)}`
      : `Time for your ${goal.category.replace(/_/g, ' ')} goal. Small steps add up!`;

  return {
    topic: String(goal.userId), // the app subscribes each device to its user's id
    notification: { title: `🎯 ${truncate(goal.title, 60)}`, body },
    data: {
      type: 'GOAL_TRACKING_TRIGGER',
      goalId,
      category: goal.category,
      androidChannelId: GOAL_CHANNEL_ID,
    },
    android: {
      priority: 'high',
      ttl: REMINDER_TTL_SECONDS * 1000,
      collapseKey: goalId,
      notification: {
        channelId: GOAL_CHANNEL_ID,
        sound: 'default',
        tag: `goal-${goalId}`,
      },
    },
    apns: {
      headers: {
        'apns-priority': '10',
        'apns-expiration': String(
          Math.floor(nowMs / 1000) + REMINDER_TTL_SECONDS
        ),
        'apns-collapse-id': `goal-${goalId}`,
      },
      payload: { aps: { sound: 'default' } },
    },
  };
};

/** Look-back window of minute slots; without Redis only the current minute is safe (no de-duplication). */
const reminderSlots = (nowMs, redis) =>
  Array.from({ length: redis ? REMINDER_LOOKBACK_MINUTES : 1 }, (_, i) =>
    localSlot(new Date(nowMs - i * 60000))
  );

/** Mongo conditions "day X at one of these times" for every distinct day in the window. */
const slotConditions = (slots, buildCondition) => {
  const timesByDay = new Map();
  for (const { day, time } of slots) {
    if (!timesByDay.has(day)) timesByDay.set(day, []);
    timesByDay.get(day).push(time);
  }
  return [...timesByDay].map(([day, times]) => buildCondition(day, times));
};

/**
 * Marks each reminder as sent in Redis (SET NX) and keeps only the ones this call won, so overlapping
 * triggers and late ticks never send the same reminder twice.
 */
const claimReminders = async (due, redis, slots, label) => {
  if (!redis || due.length === 0) return due;
  try {
    const multi = redis.multi();
    due.forEach(({ key }) =>
      multi.addCommand(['SET', key, '1', 'NX', 'EX', '86400'])
    );
    const claimed = await multi.exec();
    return due.filter((_, i) => claimed[i] === 'OK');
  } catch (error) {
    console.error(`⚠️ [${label}] Redis de-duplication failed:`, error.message);
    return due.filter(({ slot }) => slot === slots[0]);
  }
};

/** Sends in batches; failed reminders release their claim so the next tick retries them. */
const sendReminders = async (toSend, redis, stats, label) => {
  for (let i = 0; i < toSend.length; i += FCM_BATCH_SIZE) {
    const batch = toSend.slice(i, i + FCM_BATCH_SIZE);
    let responses;
    try {
      ({ responses } = await getMessaging().sendEach(
        batch.map((b) => b.message)
      ));
    } catch (error) {
      responses = batch.map(() => ({ success: false, error }));
    }

    await record(
      batch.filter((_, j) => responses[j].success).map((b) => b.message)
    );

    const retryKeys = [];
    responses.forEach((response, j) => {
      if (response.success) return void stats.sent++;
      stats.failed++;
      retryKeys.push(batch[j].key);
      console.error(`❌ [${label}] ${batch[j].id}: ${response.error?.message}`);
    });
    if (redis && retryKeys.length)
      await redis.sendCommand(['DEL', ...retryKeys]).catch(() => {});
  }
};

const logReminderRun = (label, slot, stats) =>
  console.log(
    `${label} ${slot.day} ${slot.time} (${REMINDER_TIMEZONE}): matched ${stats.matched}, sent ${stats.sent}, skipped ${stats.skipped}, failed ${stats.failed}`
  );

/**
 * Sends every goal reminder that is due now (or within the look-back window and not yet sent).
 * Safe to call from several triggers at once: each goal/date/time is sent at most once.
 *
 * @returns {Promise<{matched: number, sent: number, skipped: number, failed: number}>}
 */
// A deleted account keeps its goals and habits until it is purged, but hears nothing about them.
const deletedUserIds = () =>
  User.distinct('_id', { deletedAt: { $type: 'date' } });

const dispatchGoalReminders = async (now = new Date()) => {
  const nowMs = now.getTime();
  const redis = await getRedisClient().catch(() => null);
  const slots = reminderSlots(nowMs, redis);

  const goals = await Goal.find({
    userId: { $nin: await deletedUserIds() },
    status: GOAL_STATUS.ACTIVE,
    startDate: { $lte: now },
    $and: [
      { $or: [{ endDate: null }, { endDate: { $gte: startOfLocalDay(now) } }] },
      {
        $or: slotConditions(slots, (day, times) => ({
          selectedDays: day,
          reminderTimes: { $in: times },
        })),
      },
    ],
  })
    .select('userId title description category selectedDays reminderTimes')
    .lean();

  const stats = { matched: goals.length, sent: 0, skipped: 0, failed: 0 };
  if (goals.length === 0) return stats;

  const candidates = goals.flatMap((goal) => {
    const slot = slots.find(
      (s) =>
        goal.selectedDays.includes(s.day) && goal.reminderTimes.includes(s.time)
    );
    return slot
      ? [
          {
            goal,
            id: String(goal._id),
            slot,
            key: `${redisKeyPrefix}:goal-reminder:${goal._id}:${slot.date}:${slot.time}`,
          },
        ]
      : [];
  });
  const due = await claimReminders(candidates, redis, slots, 'Goal Reminders');
  stats.skipped = goals.length - due.length; // already sent, or not actually due
  if (due.length === 0) return stats;

  // Today's goal todos: mention the next open step, skip goals whose steps are all done.
  const todos = await Todo.find({
    goalId: { $in: due.map(({ goal }) => goal._id) },
    targetDate: new Date(`${slots[0].date}T00:00:00Z`),
  })
    .select('goalId title isCompleted')
    .sort({ createdAt: 1 })
    .lean();
  const todayByGoal = new Map();
  for (const todo of todos) {
    const entry = todayByGoal.get(String(todo.goalId)) || { pending: null };
    if (!todo.isCompleted && !entry.pending) entry.pending = todo;
    todayByGoal.set(String(todo.goalId), entry);
  }

  const toSend = [];
  for (const item of due) {
    const today = todayByGoal.get(item.id);
    if (today && !today.pending) {
      stats.skipped++; // today's work is already done
      continue;
    }
    toSend.push({
      ...item,
      message: buildGoalMessage(item.goal, today?.pending, nowMs),
    });
  }

  await sendReminders(toSend, redis, stats, 'Goal Reminders');
  logReminderRun('🎯 [Goal Reminders]', slots[0], stats);
  return stats;
};

/* -------------------------------------------------------------------------- */
/* Habit reminders                                                             */
/* -------------------------------------------------------------------------- */

const HABIT_SOUNDS = new Set(['toing', 'ting_tong_ting', 'ting_tong', 'ding']);

const buildHabitMessage = (habit, nowMs) => {
  const habitId = String(habit._id);
  const sound = HABIT_SOUNDS.has(habit.notifications.sound)
    ? habit.notifications.sound
    : null;
  // Android takes the sound from the channel, so a silent habit needs the silent one.
  const silent = habit.notifications.sound === 'silent';
  const channelId = `habit_reminders_${sound ?? (silent ? 'silent' : 'ding')}`;
  const body =
    habit.habitType === 'make'
      ? `Time to start: ${truncate(habit.actionables.start, 140)}`
      : `Remember to stop: ${truncate(habit.actionables.stop, 140)}`;

  return {
    topic: String(habit.userId),
    notification: { title: `🌱 ${truncate(habit.title, 60)}`, body },
    data: {
      type: 'HABIT_TRACKING_TRIGGER',
      habitId,
      category: habit.category,
      androidChannelId: channelId,
    },
    android: {
      priority: 'high',
      ttl: REMINDER_TTL_SECONDS * 1000,
      collapseKey: habitId,
      notification: {
        channelId,
        tag: `habit-${habitId}`,
        ...(sound && { sound }),
      },
    },
    apns: {
      headers: {
        'apns-priority': '10',
        'apns-expiration': String(
          Math.floor(nowMs / 1000) + REMINDER_TTL_SECONDS
        ),
        'apns-collapse-id': `habit-${habitId}`,
      },
      payload: {
        aps: sound
          ? { sound: `${sound}.mp3` }
          : silent
            ? {}
            : { sound: 'default' },
      },
    },
  };
};

/**
 * Sends every habit reminder due now (or in the look-back window and not yet sent).
 * Skips habits whose three actions are already done today.
 *
 * @returns {Promise<{matched: number, sent: number, skipped: number, failed: number}>}
 */
const dispatchHabitReminders = async (now = new Date()) => {
  const nowMs = now.getTime();
  const redis = await getRedisClient().catch(() => null);
  const slots = reminderSlots(nowMs, redis);
  const todayUtc = new Date(`${slots[0].date}T00:00:00Z`);

  const habits = await Habit.find({
    userId: { $nin: await deletedUserIds() },
    status: HABIT_STATUS.ACTIVE,
    startDate: { $lte: todayUtc },
    endDate: { $gte: startOfLocalDay(now) },
    $or: slotConditions(slots, (day, times) => ({
      'notifications.times': { $in: times },
      $or: [{ 'notifications.isEveryDay': true }, { selectedDays: day }],
    })),
  })
    .select({
      userId: 1,
      title: 1,
      category: 1,
      habitType: 1,
      actionables: 1,
      selectedDays: 1,
      notifications: 1,
      trackingLogs: { $elemMatch: { date: todayUtc } },
    })
    .lean();

  const stats = { matched: habits.length, sent: 0, skipped: 0, failed: 0 };
  if (habits.length === 0) return stats;

  const candidates = habits.flatMap((habit) => {
    const slot = slots.find(
      (s) =>
        habit.notifications.times.includes(s.time) &&
        (habit.notifications.isEveryDay || habit.selectedDays.includes(s.day))
    );
    return slot
      ? [
          {
            habit,
            id: String(habit._id),
            slot,
            key: `${redisKeyPrefix}:habit-reminder:${habit._id}:${slot.date}:${slot.time}`,
          },
        ]
      : [];
  });
  const due = await claimReminders(candidates, redis, slots, 'Habit Reminders');

  const toSend = [];
  for (const item of due) {
    const log = item.habit.trackingLogs?.[0];
    if (log?.isStopCompleted && log.isStartCompleted && log.isContinueCompleted)
      continue; // done today
    toSend.push({ ...item, message: buildHabitMessage(item.habit, nowMs) });
  }
  stats.skipped = habits.length - toSend.length;

  await sendReminders(toSend, redis, stats, 'Habit Reminders');
  logReminderRun('🌱 [Habit Reminders]', slots[0], stats);
  return stats;
};

/* -------------------------------------------------------------------------- */
/* Plan ending reminders                                                       */
/* -------------------------------------------------------------------------- */

const PLAN_REMINDER_HOUR = 10; // local time (REMINDER_TIMEZONE)
const PLAN_PUSH_BATCH = 20;
const DAILY_FROM = 5; // a plan that is ending is mentioned every day from here
const RENEWAL_NOTICE_DAYS = [3, 1];

const inDays = (days) =>
  days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;

/** The push for a user whose trial or paid period is `daysLeft` calendar days from its end. */
const planMessage = ({ kind, daysLeft }) => {
  const data = (type) => ({ type, daysLeft });
  if (kind === 'renews') {
    return RENEWAL_NOTICE_DAYS.includes(daysLeft)
      ? {
          title: '💳 Premium renews soon',
          body: `Your Premium plan renews ${inDays(daysLeft)}.`,
          data: data('PLAN_RENEWING'),
        }
      : null;
  }
  const name = kind === 'trial' ? 'free trial' : 'Premium plan';
  const prefix = kind === 'trial' ? 'TRIAL' : 'PLAN';
  if (daysLeft === -1) {
    return {
      title: `🚨 Your ${name} has ended`,
      body: 'You can still view your data. Upgrade to keep adding and ticking off.',
      data: data(`${prefix}_ENDED`),
    };
  }
  if (daysLeft < 0 || daysLeft > DAILY_FROM) return null;
  return {
    title: `⏳ Your ${name} ends ${inDays(daysLeft)}`,
    body:
      kind === 'trial'
        ? 'Upgrade to Premium to keep your goals, habits and tasks going.'
        : 'Renew to keep your goals, habits and tasks going.',
    data: data(`${prefix}_ENDING`),
  };
};

/** Trials, paid periods and ended plans whose end is close enough to mention. */
const findPlanReminders = async (todayStart) => {
  const from = new Date(todayStart.getTime() - DAY_MS);
  const to = new Date(todayStart.getTime() + (DAILY_FROM + 1) * DAY_MS);
  const window = { $gte: from, $lt: to };

  const users = await User.find({
    isActive: true,
    deletedAt: null,
    $or: [
      {
        subscriptionPlan: SUBSCRIPTION_PLAN.FREE_TRIAL,
        trialExpiresAt: window,
      },
      {
        subscriptionPlan: { $in: PAID_PLANS },
        subscriptionStatus: { $in: PAID_SUBSCRIPTION_STATUSES },
        currentPeriodEnd: window,
      },
      {
        subscriptionPlan: SUBSCRIPTION_PLAN.FREE_TRIAL,
        subscriptionStatus: SUBSCRIPTION_STATUS.CANCELED,
        subscriptionEndsAt: window,
      },
    ],
  })
    .select(
      'subscriptionPlan subscriptionStatus trialExpiresAt currentPeriodEnd cancelAtPeriodEnd subscriptionEndsAt'
    )
    .lean();

  return users.flatMap((user) => {
    const paid = PAID_PLANS.includes(user.subscriptionPlan);
    // Someone who has paid before is told about Premium, not about the old trial.
    const lapsed = !paid && user.subscriptionEndsAt;
    const end = paid
      ? user.currentPeriodEnd
      : (user.subscriptionEndsAt ?? user.trialExpiresAt);
    if (!end) return [];
    const daysLeft = Math.round((startOfLocalDay(end) - todayStart) / DAY_MS);
    if (lapsed && daysLeft !== -1) return [];
    const kind = paid
      ? user.cancelAtPeriodEnd
        ? 'premium'
        : 'renews'
      : lapsed
        ? 'premium'
        : 'trial';
    const message = planMessage({ kind, daysLeft });
    return message ? [{ id: user._id, ...message }] : [];
  });
};

const dispatchPlanReminders = async (now = new Date()) => {
  const { date, time } = localSlot(now);
  const hour = Number(time.slice(0, 2));
  if (hour < PLAN_REMINDER_HOUR) return { ran: false };

  const redis = await getRedisClient().catch(() => null);
  const flagKey = `${redisKeyPrefix}:trial-reminders:${date}`;
  if (redis) {
    const claimed = await redis
      .sendCommand(['SET', flagKey, '1', 'NX', 'EX', '90000'])
      .catch(() => 'OK');
    if (claimed !== 'OK') return { ran: false };
  } else if (hour !== PLAN_REMINDER_HOUR || Number(time.slice(3)) > 4) {
    return { ran: false };
  }

  try {
    const jobs = await findPlanReminders(startOfLocalDay(now));
    const stats = { ran: true, matched: jobs.length, sent: 0, failed: 0 };
    for (let i = 0; i < jobs.length; i += PLAN_PUSH_BATCH) {
      const results = await Promise.allSettled(
        jobs
          .slice(i, i + PLAN_PUSH_BATCH)
          .map((job) =>
            sendNotificationRaw(
              job.id,
              job.title,
              job.body,
              job.data,
              'billing_reminders'
            )
          )
      );
      results.forEach((r) =>
        r.status === 'fulfilled' ? stats.sent++ : stats.failed++
      );
    }
    console.log(
      `💳 [Plan Reminders] ${date}: matched ${stats.matched}, sent ${stats.sent}, failed ${stats.failed}`
    );
    return stats;
  } catch (error) {
    if (redis) await redis.sendCommand(['DEL', flagKey]).catch(() => {}); // let the next tick retry
    throw error;
  }
};

const initPlanReminderScheduler = () => {
  cron.schedule('* * * * *', () =>
    dispatchPlanReminders().catch((error) =>
      console.error('🚨 [Plan Reminders] Run failed:', error.message)
    )
  );
};

const initGoalReminderScheduler = () => {
  cron.schedule('* * * * *', () =>
    dispatchGoalReminders().catch((error) =>
      console.error('🚨 [Goal Reminders] Run failed:', error.message)
    )
  );
};

/**
 * Local / long-running servers: checks habit reminders every minute.
 * On Vercel the same work runs through GET /api/v1/cron/reminders instead.
 */
const initHabitReminderScheduler = () => {
  cron.schedule('* * * * *', () =>
    dispatchHabitReminders().catch((error) =>
      console.error('🚨 [Habit Reminders] Run failed:', error.message)
    )
  );
};

module.exports = {
  initGoalReminderScheduler,
  initHabitReminderScheduler,
  initPlanReminderScheduler,
  dispatchGoalReminders,
  dispatchHabitReminders,
  dispatchPlanReminders,
};
