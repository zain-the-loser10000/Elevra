/**
 * @file habit.route.js
 * @module routes/habitRoutes
 * @description Habit endpoints, mounted at /api/v1/habit. Every route requires a session.
 */

const express = require('express');
const habitController = require('../controllers/habit.controller');
const { protect, aiLimiter } = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(protect);

router.get('/get-habit-categories', habitController.getHabitsConstants);
router.get('/get-all-habits', habitController.getAllHabits);

router.post(
  '/generate-ai-habit-actionable',
  aiLimiter,
  habitController.generateAiAssistedActionables
);
router.post('/generate-new-habit', habitController.createHabit);

router.patch('/update-habit/:habitId', habitController.updateHabit);
router.patch(
  '/mark-actionable-complete/:habitId',
  habitController.toggleActionableCompletion
);

router.delete('/delete-habit/:habitId', habitController.deleteHabit);

module.exports = router;
