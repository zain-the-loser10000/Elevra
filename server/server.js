/**
 * @file server.js
 * @module server
 * @description Entry point for the Elevra backend application.
 */

// 1. Critical Catch-All for Synchronous Faults
process.on('uncaughtException', (err) => {
  console.error(
    '💥 CRITICAL UNCAUGHT EXCEPTION! Shutting down process safely...'
  );
  console.error(err.name, err.message, err.stack);
  process.exit(1);
});

require('dotenv').config();

const express = require('express');
const cron = require('node-cron');
const cookieParser = require('cookie-parser');
const { connectDB, closeDB } = require('./src/config/db.config');
const AppError = require('./src/errors/app-error');
const {
  applySecurityMiddleware,
} = require('./src/middlewares/security.middleware');

const {
  initGoalReminderScheduler,
  initPlanReminderScheduler,
  initHabitReminderScheduler,
} = require('./src/services/notification.service');

const {
  executeDailyTodoRollOver,
} = require('./src/controllers/todo.controller');

const { initAnalyticsSchedulers } = require('./src/workers/analytic.schedular');
const {
  purgeDeletedAccounts,
  restoreApprovedAccounts,
} = require('./src/services/account.service');

// Import Routers
const authRoutes = require('./src/routes/auth.route');
const userRoutes = require('./src/routes/user.route');
const goalRoutes = require('./src/routes/goal.route');
const cronRoutes = require('./src/routes/cron.route');
const analyticRoutes = require('./src/routes/analytic.route');
const todoRoutes = require('./src/routes/todo.route');
const journalRoutes = require('./src/routes/journal.route');
const habitRoutes = require('./src/routes/habit.route');
const notificationRoutes = require('./src/routes/notification.route');
const subscriptionRoutes = require('./src/routes/subscription.route');
const webhookRoutes = require('./src/routes/webhook.route');

const PORT = process.env.PORT || 5000;
const ENV = process.env.NODE_ENV || 'development';

// Initialize Express app
const app = express();

app.set('trust proxy', 1);

// Security Middleware
applySecurityMiddleware(app);

// Core Middleware
app.use(cookieParser());

// A serverless instance can receive a request before MongoDB is connected, so wait for it.
app.use('/api/v1', async (req, res, next) => {
  try {
    await connectDB();
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    return next(new AppError('Database is unavailable. Try again.', 503));
  }
  next();
});

// Polar Webhook (Must be before body parsers)
app.use('/api/v1/webhook', webhookRoutes);

// Body Parsers
// A recovery appeal carries an ID photo and a video, so only it may be large. Parsed first.
app.use('/api/v1/auth/recovery-appeal', express.json({ limit: '4.4mb' }));
app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: true, limit: '20kb' }));

// Routes
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'ELEVRA Backend API is Running Securely',
    uptime: process.uptime(),
    environment: ENV,
  });
});

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// Public page that Google Play asks for ("how do I delete my account"). It mirrors the app:
// Profile > Delete account (client/.../DeleteAccount.jsx) and the 30-day recovery rules
// (src/constants/account.constant.js).
const DELETE_ACCOUNT_PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="index,follow">
  <title>Delete your Elevra account</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0; padding: 24px 16px 40px;
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      background: #FBFAF0; color: #0A2619; line-height: 1.6;
    }
    .wrap { max-width: 560px; margin: 0 auto; }
    header { text-align: center; padding: 28px 16px; border-radius: 20px 20px 0 0;
      background: linear-gradient(160deg, #02733F, #014E31 60%, #00301F); color: #FBFAF0; }
    header .brand { font-size: 28px; letter-spacing: 3px; font-weight: 600; }
    header .brand span { color: #F9C034; }
    header p { margin: 6px 0 0; color: rgba(251, 250, 240, 0.8); font-size: 15px; }
    .card { background: #FFFEF8; border: 1px solid #E6E2C3; border-top: 0;
      border-radius: 0 0 20px 20px; padding: 28px 24px; box-shadow: 0 8px 24px rgba(10, 38, 25, 0.08); }
    h1 { margin: 0 0 8px; font-size: 22px; }
    h2 { margin: 28px 0 10px; font-size: 17px; color: #014E31; }
    p { margin: 0 0 12px; color: #2E4A3B; font-size: 15px; }
    ol { margin: 0; padding: 0; list-style: none; counter-reset: step; }
    ol li { position: relative; margin: 0 0 12px; padding: 12px 14px 12px 52px; min-height: 46px;
      background: #F5F2DC; border-radius: 12px; font-size: 15px; counter-increment: step; }
    ol li::before { content: counter(step); position: absolute; left: 12px; top: 10px;
      width: 28px; height: 28px; border-radius: 50%; background: #014E31; color: #FDEF94;
      font-weight: 600; font-size: 14px; text-align: center; line-height: 28px; }
    .note { padding: 14px 16px; border-radius: 12px; font-size: 14.5px; margin: 0 0 12px; }
    .note.keep { background: rgba(248, 179, 32, 0.16); border: 1px solid rgba(248, 179, 32, 0.42); }
    .note.erase { background: rgba(200, 68, 60, 0.10); border: 1px solid rgba(200, 68, 60, 0.30); }
    .note strong { display: block; margin-bottom: 2px; }
    ul { margin: 0 0 12px; padding-left: 20px; color: #2E4A3B; font-size: 15px; }
    li b, p b { color: #0A2619; }
    footer { margin-top: 24px; text-align: center; font-size: 13px; color: #5F7368; }
    a { color: #014E31; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div class="brand">ELEV<span>R</span>A</div>
      <p>Account deletion</p>
    </header>
    <main class="card">
      <h1>How to delete your Elevra account</h1>
      <p>You can delete your account yourself, from inside the Elevra app. It takes under a minute.</p>

      <h2>Steps</h2>
      <ol>
        <li>Open the <b>Elevra</b> app and sign in.</li>
        <li>On the <b>Home</b> screen, tap your <b>profile picture</b> to open your Profile.</li>
        <li>Scroll to the bottom and tap <b>Delete account</b> (below <b>Log out</b>).</li>
        <li>Read the notice, then tick <b>&ldquo;I understand what gets deleted&rdquo;</b>.</li>
        <li>Tap <b>Delete my account</b>, then confirm with <b>Yes, delete it</b>.</li>
      </ol>

      <h2>What happens next</h2>
      <div class="note keep">
        <strong>Your subscription stops</strong>
        Any active subscription stops renewing, so you are not charged again.
      </div>
      <div class="note keep">
        <strong>You have 30 days to change your mind</strong>
        Your data is kept for 30 days. To recover the account, open the app, sign in and
        start the verification: a short video selfie and a government ID. Once the check
        is approved, your account comes back after 24 hours.
      </div>
      <div class="note erase">
        <strong>After 30 days, everything is erased for good</strong>
        If you do not recover it in time, your account and all of its data are permanently
        deleted and cannot be restored.
      </div>

      <h2>What is deleted</h2>
      <ul>
        <li>Your account and sign-in details (name, email, profile)</li>
        <li>Goals, habits and to-dos</li>
        <li>Journal entries</li>
        <li>Insights, analytics and notifications</li>
      </ul>

      <h2>Need help?</h2>
      <p>If you cannot open the app, write to us at
        <a href="mailto:support.elevra@gmail.com">support.elevra@gmail.com</a>
        from the email address of your account.</p>
    </main>
    <footer>&copy; Elevra</footer>
  </div>
</body>
</html>`;

app.get('/delete-account', (req, res) => {
  res.status(200).type('html').send(DELETE_ACCOUNT_PAGE);
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/user', userRoutes);
app.use('/api/v1/goal', goalRoutes);
app.use('/api/v1/cron', cronRoutes);
app.use('/api/v1/analytic', analyticRoutes);
app.use('/api/v1/todo', todoRoutes);
app.use('/api/v1/journal', journalRoutes);
app.use('/api/v1/habit', habitRoutes);
app.use('/api/v1/notification', notificationRoutes);
app.use('/api/v1/subscription', subscriptionRoutes);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('❌ Error:', err.message);

  // AppError uses `statusCode`; Express/body-parser errors use `status`.
  const candidate = err.statusCode || err.status;
  const statusCode =
    Number.isInteger(candidate) && candidate >= 400 && candidate <= 599
      ? candidate
      : 500;

  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
    ...(statusCode < 500 && err.code && { code: err.code }),
    ...(ENV === 'development' && { stack: err.stack }),
  });
});

// ────────────────────────────────────────────────────────────────────────────────
// DATABASE CONNECTION (Critical for Vercel Serverless)
// ────────────────────────────────────────────────────────────────────────────────

// Start connecting on a cold start, before the first request asks.
connectDB()
  .then(() => console.log('✅ MongoDB connected successfully'))
  .catch((error) =>
    console.error('❌ MongoDB connection failed:', error.message)
  );

// ────────────────────────────────────────────────────────────────────────────────
// BACKGROUND SERVICES (Local Development Only)
// ────────────────────────────────────────────────────────────────────────────────

async function initializeBackgroundServices() {
  try {
    // Notification Schedulers
    initGoalReminderScheduler();
    initPlanReminderScheduler();
    initHabitReminderScheduler();
    console.log('✅ Notification schedulers initialized');

    // Analytics Schedulers
    try {
      initAnalyticsSchedulers();
      console.log('🤖 Gemini AI Analytics initialized');
    } catch (e) {
      console.error('❌ Analytics scheduler failed:', e.message);
    }

    // Approved recovery appeals whose wait is over
    cron.schedule('*/5 * * * *', () =>
      restoreApprovedAccounts().catch((error) =>
        console.error('❌ Account restore failed:', error.message)
      )
    );

    // Deleted accounts whose recovery window has closed
    cron.schedule('0 * * * *', () =>
      purgeDeletedAccounts().catch((error) =>
        console.error('❌ Account purge failed:', error.message)
      )
    );

    // Daily Todo Rollover
    cron.schedule(
      '0 0 * * *',
      async () => {
        console.log('🔄 Running daily todo rollover...');
        try {
          await executeDailyTodoRollOver();
        } catch (err) {
          console.error('❌ Todo rollover failed:', err.message);
        }
      },
      { timezone: process.env.REMINDER_TIMEZONE || 'Asia/Karachi' }
    );

    console.log('🚀 All background services initialized');
  } catch (error) {
    console.error(
      '❌ Background services initialization failed:',
      error.message
    );
  }
}

// ────────────────────────────────────────────────────────────────────────────────
// VERCEL EXPORT
// ────────────────────────────────────────────────────────────────────────────────
module.exports = app;

// ────────────────────────────────────────────────────────────────────────────────
// LOCAL DEVELOPMENT SERVER
// ────────────────────────────────────────────────────────────────────────────────
if (require.main === module) {
  if (ENV !== 'production') {
    initializeBackgroundServices().catch(console.error);
  }

  const server = app.listen(PORT, () => {
    console.log(`🌐 MODE: ${ENV}`);
    console.log(`🔌 Server running on http://localhost:${PORT}`);
  });

  // Graceful Shutdown
  process.on('unhandledRejection', (err) => {
    console.error('⚠️ UNHANDLED PROMISE REJECTION:', err);
    handleGracefulShutdown('unhandledRejection');
  });

  process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));

  function handleGracefulShutdown(signal) {
    console.log(`\n👋 ${signal} received. Shutting down gracefully...`);

    server.close(async () => {
      try {
        await closeDB();
        console.log('💚 Clean shutdown completed');
        process.exit(0);
      } catch (err) {
        console.error('❌ Error during shutdown:', err);
        process.exit(1);
      }
    });

    setTimeout(() => process.exit(1), 10000);
  }
}
