const express = require('express');
const { body } = require('express-validator');
const { createBooking, getMyBookings, getBookingById } = require('../controllers/bookingController');
const { protect } = require('../middleware/auth');

const router = express.Router();

// Validation
const bookingValidation = [
  body('service').isIn(['balloon_decoration', 'wedding_planning', 'photography']).withMessage('Invalid service'),
  body('price').isNumeric().withMessage('Price must be a number'),
  body('eventDate').isISO8601().withMessage('Valid event date is required'),
  body('eventTime').notEmpty().withMessage('Event time is required'),
];

// Routes
router.post('/', protect, bookingValidation, createBooking);
router.get('/my-bookings', protect, getMyBookings);
router.get('/:id', protect, getBookingById);

module.exports = router;
