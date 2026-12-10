/**
 * @file journal.route.js
 * @module routes/journalRoutes
 * @description Journal endpoints, mounted at /api/v1/journal. Every route requires a session.
 */

const express = require('express');
const journalController = require('../controllers/journal.controller');
const { protect } = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(protect);

router.get('/get-journals-categories', journalController.getJournalConstants);
router.get('/get-all-journals', journalController.getAllJournals);
router.post('/create-new-journal', journalController.createJournal);

module.exports = router;
