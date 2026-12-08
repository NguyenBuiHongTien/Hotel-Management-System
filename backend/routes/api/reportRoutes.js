// routes/api/reportRoutes.js
const express = require('express');
const asyncHandler = require('express-async-handler');
const router = express.Router();
const {
  getOccupancyReportPreview,
  saveOccupancyReport,
  getRevenueReportPreview,
  saveRevenueReport,
  listGeneratedReports,
  getGeneratedReportById,
  exportComprehensiveReport,
} = require('../../controllers/reportController');
const { protect, authorize } = require('../../middleware/authMiddleware');
const { getPerformance } = require('../../services/managerAnalyticsService');

router.use(protect, authorize('manager', 'accountant'));

// Previews (GET, no DB write)
router.get('/occupancy', getOccupancyReportPreview);
router.get('/revenue', getRevenueReportPreview);
router.get('/performance', asyncHandler(async (req, res) => {
  const days = req.query.days ?? '30';
  if (days !== '30' && days !== '90') {
    return res.status(400).json({ message: 'days must be 30 or 90' });
  }
  return res.json(await getPerformance(Number(days)));
}));
router.get('/comprehensive/export', exportComprehensiveReport);

// Persisted reports (POST writes DB)
router.post('/occupancy/save', saveOccupancyReport);
router.post('/revenue/save', saveRevenueReport);

// List / detail saved reports
router.get('/', listGeneratedReports);
router.get('/:reportId', getGeneratedReportById);

module.exports = router;
