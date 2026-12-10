/**
 * @file goal.route.js
 * @module routes/goalRoutes
 * @description Goal endpoints, mounted at /api/v1/goal. Every route requires a session.
 */

const express = require('express');
const goalController = require('../controllers/goal.controller');
const { protect, aiLimiter } = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(protect);

router.get('/get-goals-categories', goalController.getGoalConstants);
router.get('/get-user-goals', goalController.getAllGoals);

router.post(
  '/generate-ai-description',
  aiLimiter,
  goalController.generateAiDescription
);
router.post('/generate-new-goal', aiLimiter, goalController.generateNewGoal);

router.patch('/update-goal/:goalId', goalController.updateGoal);
router.patch('/mark-goal-completed/:goalId', goalController.markGoalCompleted);
router.patch('/:goalId/task/:taskId', goalController.toggleTaskStatus);

router.delete('/delete-goal/:goalId', goalController.deleteGoal);

module.exports = router;
