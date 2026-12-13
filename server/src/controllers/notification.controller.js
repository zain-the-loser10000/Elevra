/**
 * @file notification.controller.js
 * @module controllers/notification
 * @description The signed-in user's notification list.
 */

const Notification = require('../models/notification.schema');

const LIST_LIMIT = 50;

exports.getAllNotifications = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ userId })
        .sort({ createdAt: -1 })
        .limit(LIST_LIMIT)
        .lean(),
      Notification.countDocuments({ userId, isRead: false }),
    ]);
    return res.status(200).json({
      success: true,
      message: 'Notifications retrieved successfully.',
      notifications,
      unreadCount,
    });
  } catch (error) {
    return next(error);
  }
};

exports.markAllRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { userId: req.user.userId, isRead: false },
      { $set: { isRead: true } }
    );
    return res
      .status(200)
      .json({ success: true, message: 'Notifications marked as read.' });
  } catch (error) {
    return next(error);
  }
};
