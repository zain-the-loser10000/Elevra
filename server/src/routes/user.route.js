/**
 * @file user.route.js
 * @module routes/userRoutes
 * @description Signed-in user's profile and account, mounted at /api/v1/user.
 */

const express = require('express');
const userController = require('../controllers/user.controller');
const { protect } = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(protect);

router.get('/get-profile', userController.getProfile);
router.patch('/update-profile', userController.updateProfile);
router.delete('/delete-profile', userController.deleteAccount);

module.exports = router;
