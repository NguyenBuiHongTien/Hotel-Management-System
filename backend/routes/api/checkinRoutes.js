// routes/api/checkinRoutes.js
const express = require('express');
const router = express.Router();
const {
    checkIn,
    checkOut,
    markNoShow,
} = require('../../controllers/checkinController');
const { protect, authorize } = require('../../middleware/authMiddleware');
const { checkInRules, checkOutRules, noShowRules } = require('../../validators/checkinValidators');
const { validate } = require('../../middleware/validationMiddleware');

// Receptionist only
router.post('/checkin', protect, authorize('receptionist'), checkInRules, validate, checkIn);
router.post('/checkout', protect, authorize('receptionist'), checkOutRules, validate, checkOut);
router.post('/checkin/no-show', protect, authorize('receptionist'), noShowRules, validate, markNoShow);

module.exports = router;
