/**
 * @file notification.service.js
 * @module services/notificationService
 * @description Background engine and direct routing modules for Firebase Cloud Messaging (FCM) with centralized error handling.
 */

const admin = require('firebase-admin');
const { getMessaging } = require('firebase-admin/messaging');
const crypto = require('crypto');
const cron = require('node-cron');
const Goal = require('../models/goal.schema');
const Habit = require('../models/habit.schema');
const Todo = require('../models/todo.schema');
const User = require('../models/user.schema');
const AppError = require('../errors/app-error');
const { getRedisClient, redisKeyPrefix } = require('../config/redis.config');
const { GOAL_STATUS } = require('../constants/goal.constant');
const { HABIT_STATUS } = require('../constants/habit.constant');
const { SUBSCRIPTION_PLAN } = require('../constants/subscription.constant');
const { TRIAL_DAYS } = require('../config/auth.config');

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
const dispatchGoalReminders = async (now = new Date()) => {
  const nowMs = now.getTime();
  const redis = await getRedisClient().catch(() => null);
  const slots = reminderSlots(nowMs, redis);

  const goals = await Goal.find({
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
  const channelId = `habit_reminders_${sound ?? 'ding'}`; // Android takes the sound from the channel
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
          : habit.notifications.sound === 'silent'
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
    status: HABIT_STATUS.ACTIVE,
    startDate: { $lte: now },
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
/* Free-trial reminders                                                        */
/* -------------------------------------------------------------------------- */

const TRIAL_REMINDER_HOUR = 10; // local time (REMINDER_TIMEZONE)
const TRIAL_NUDGE_FIRST_DAY = 10;
const TRIAL_PUSH_BATCH = 20;

/**
 * What (if anything) a trial user should hear today. `trialDay` is 1 on the first day of the trial.
 * From day 10 on, each user gets two nudges on days picked deterministically from their id, plus one
 * notice the day after the trial ends.
 */
const trialMessage = (userId, trialDay) => {
  if (trialDay === TRIAL_DAYS + 1) {
    return {
      title: '🚨 Free Trial Expired',
      body: `Your ${TRIAL_DAYS}-day trial has ended and creating new goals, habits and todos is now locked. Upgrade to Premium to restore full access!`,
      data: { type: 'TRIAL_EXPIRED_ALERT', daysPassed: trialDay },
    };
  }
  if (trialDay < TRIAL_NUDGE_FIRST_DAY || trialDay > TRIAL_DAYS) return null;

  const candidates = Array.from(
    { length: TRIAL_DAYS - TRIAL_NUDGE_FIRST_DAY + 1 },
    (_, i) => TRIAL_NUDGE_FIRST_DAY + i
  );
  const hash = crypto
    .createHash('sha256')
    .update(`${userId}-trial-nudge`)
    .digest();
  const first = hash.readUInt32BE(0) % candidates.length;
  let second = hash.readUInt32BE(4) % candidates.length;
  if (second === first) second = (first + 1) % candidates.length;

  if (trialDay !== candidates[first] && trialDay !== candidates[second])
    return null;
  return {
    title: '⚡ Lock In Your Routine',
    body: `Your ${TRIAL_DAYS}-day free trial is wrapping up soon (Day ${trialDay}/${TRIAL_DAYS})! Upgrade now to keep creating goals, habits and todos uninterrupted.`,
    data: { type: 'TRIAL_ACTIVE_NUDGE', daysPassed: trialDay },
  };
};

/**
 * Sends today's trial notices. Runs once per local day, from TRIAL_REMINDER_HOUR on (a Redis flag keeps
 * the every-minute cron from repeating it; without Redis it only fires in the first minutes of that hour).
 *
 * @returns {Promise<{ran: boolean, matched?: number, sent?: number, failed?: number}>}
 */
const dispatchTrialReminders = async (now = new Date()) => {
  const { date, time } = localSlot(now);
  const hour = Number(time.slice(0, 2));
  if (hour < TRIAL_REMINDER_HOUR) return { ran: false };

  const redis = await getRedisClient().catch(() => null);
  const flagKey = `${redisKeyPrefix}:trial-reminders:${date}`;
  if (redis) {
    const claimed = await redis
      .sendCommand(['SET', flagKey, '1', 'NX', 'EX', '90000'])
      .catch(() => 'OK');
    if (claimed !== 'OK') return { ran: false };
  } else if (hour !== TRIAL_REMINDER_HOUR || Number(time.slice(3)) > 4) {
    return { ran: false };
  }

  try {
    const todayStart = startOfLocalDay(now);
    // Trials that end within the next days, or ended yesterday.
    const users = await User.find({
      isActive: true,
      subscriptionPlan: SUBSCRIPTION_PLAN.FREE_TRIAL,
      trialExpiresAt: {
        $gte: new Date(todayStart.getTime() - 2 * DAY_MS),
        $lt: new Date(
          todayStart.getTime() +
            (TRIAL_DAYS - TRIAL_NUDGE_FIRST_DAY + 2) * DAY_MS
        ),
      },
    })
      .select('_id trialExpiresAt')
      .lean();

    const jobs = users.flatMap((user) => {
      const trialStart = startOfLocalDay(
        new Date(user.trialExpiresAt.getTime() - TRIAL_DAYS * DAY_MS)
      );
      const trialDay = Math.round((todayStart - trialStart) / DAY_MS) + 1;
      const message = trialMessage(user._id, trialDay);
      return message ? [{ id: user._id, ...message }] : [];
    });

    const stats = { ran: true, matched: jobs.length, sent: 0, failed: 0 };
    for (let i = 0; i < jobs.length; i += TRIAL_PUSH_BATCH) {
      const results = await Promise.allSettled(
        jobs
          .slice(i, i + TRIAL_PUSH_BATCH)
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
      `💳 [Trial Reminders] ${date}: matched ${stats.matched}, sent ${stats.sent}, failed ${stats.failed}`
    );
    return stats;
  } catch (error) {
    if (redis) await redis.sendCommand(['DEL', flagKey]).catch(() => {}); // let the next tick retry
    throw error;
  }
};

/** Local / long-running servers: the daily check runs from the every-minute tick. */
const initTrialReminderScheduler = () => {
  cron.schedule('* * * * *', () =>
    dispatchTrialReminders().catch((error) =>
      console.error('🚨 [Trial Reminders] Run failed:', error.message)
    )
  );
};

/**
 * Local / long-running servers: checks goal reminders every minute.
 * On Vercel the same work runs through GET /api/v1/cron/goal-reminders instead.
 */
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
  initTrialReminderScheduler,
  dispatchGoalReminders,
  dispatchHabitReminders,
  dispatchTrialReminders,
};
