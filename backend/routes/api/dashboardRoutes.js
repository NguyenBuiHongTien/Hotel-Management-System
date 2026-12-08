// routes/api/dashboardRoutes.js
const express = require('express');
const asyncHandler = require('express-async-handler');
const router = express.Router();
const {
    getRevenueDashboard
} = require('../../controllers/dashboardController');
const { protect, authorize } = require('../../middleware/authMiddleware');
const { getOutlook } = require('../../services/managerAnalyticsService');

// Manager only
router.use(protect, authorize('manager'));

router.get('/revenue', getRevenueDashboard);
router.get('/outlook', asyncHandler(async (_req, res) => res.json(await getOutlook())));

module.exports = router;
