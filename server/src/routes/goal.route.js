/**
 * @file goal.route.js
 * @module routes/goalRoutes
 * @description Goal endpoints, mounted at /api/v1/goal. Every route requires a session.
 */

const express = require('express');
const goalController = require('../controllers/goal.controller');
const {
  protect,
  requireAccess,
  aiLimiter,
} = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(protect);

router.get('/get-goals-categories', goalController.getGoalConstants);
router.get('/get-user-goals', goalController.getAllGoals);

router.post(
  '/generate-ai-description',
  requireAccess,
  aiLimiter,
  goalController.generateAiDescription
);
router.post('/generate-new-goal', aiLimiter, goalController.generateNewGoal);

router.patch(
  '/update-goal/:goalId',
  requireAccess,
  aiLimiter,
  goalController.updateGoal
);
router.patch(
  '/mark-goal-completed/:goalId',
  requireAccess,
  goalController.markGoalCompleted
);
router.patch(
  '/:goalId/task/:taskId',
  requireAccess,
  goalController.toggleTaskStatus
);

router.delete('/delete-goal/:goalId', goalController.deleteGoal);

module.exports = router;
