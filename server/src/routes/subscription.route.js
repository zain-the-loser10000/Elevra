/**
 * @file subscription.route.js
 * @module routes/subscriptionRoutes
 * @description Subscription endpoints, mounted at /api/v1/subscription. Every route requires a session.
 */

const express = require('express');
const subscriptionController = require('../controllers/subscription.controller');
const googlePlayController = require('../controllers/google-play.controller');
const { protect } = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(protect);

router.post(
  '/create-subscription-checkout',
  subscriptionController.createCheckoutSession
);
router.post('/google/verify', googlePlayController.verifyPurchase);
router.post('/customer-portal', subscriptionController.createPortalSession);
router.get('/status', subscriptionController.getStatus);
router.post('/cancel', subscriptionController.cancelSubscription);
router.post('/resume', subscriptionController.resumeSubscription);

module.exports = router;
