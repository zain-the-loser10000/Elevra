/**
 * @file analytic.route.js
 * @module routes/analyticRoutes
 * @description Analytics endpoints, mounted at /api/v1/analytic. Every route requires a session.
 */

const express = require('express');
const analyticController = require('../controllers/analytic.controller');
const { protect } = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(protect);

router.get('/get-goal-analytic', analyticController.getGoalsAnalytics);
router.get('/get-journal-analytic', analyticController.getJournalAnalytics);
router.get('/get-todo-analytic', analyticController.getTodoAnalytics);
router.get('/get-habit-analytic', analyticController.getHabitAnalytics);
router.get('/export-analytics', analyticController.exportAnalyticsData);

module.exports = router;
