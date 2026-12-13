/**
 * @file webhook.route.js
 * @module routes/webHookRoutes
 * @description Polar webhook endpoint, mounted at /api/v1/webhook before the JSON body parser (the signature needs the raw body).
 */

const express = require('express');
const webHookController = require('../controllers/webhook.controller');

const googlePlayController = require('../controllers/google-play.controller');

const router = express.Router();

router.post(
  '/polar-webhook',
  express.raw({ type: 'application/json' }),
  webHookController.handleWebhook
);

router.post(
  '/google-play',
  express.json({ limit: '20kb' }),
  googlePlayController.handleNotification
);

module.exports = router;
