/**
 * @file notification.route.js
 * @module routes/notificationRoutes
 * @description Notification endpoints, mounted at /api/v1/notification. Every route requires a
 * session.
 */

const express = require('express');
const notificationController = require('../controllers/notification.controller');
const { protect } = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(protect);

router.get(
  '/get-all-notifications',
  notificationController.getAllNotifications
);
router.patch('/mark-all-read', notificationController.markAllRead);

module.exports = router;
