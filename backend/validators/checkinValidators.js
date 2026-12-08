const { body } = require('express-validator');

const bookingIdRule = body('bookingId')
  .notEmpty().withMessage('bookingId is required')
  .isMongoId().withMessage('bookingId must be a valid Mongo ID');

function reasonRule(field) {
  return body(field).isString().withMessage('Reason must be text').bail()
    .trim().isLength({ min: 1, max: 500 }).withMessage('Reason must contain 1 to 500 characters');
}

const checkInRules = [bookingIdRule, reasonRule('lateArrivalReason').optional()];
const checkOutRules = [bookingIdRule];
const noShowRules = [bookingIdRule, reasonRule('reason')];

module.exports = {
  checkInRules,
  checkOutRules,
  noShowRules,
};
