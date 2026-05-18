const express = require('express');
const {
  getAllBookings,
  getStats,
  updateBookingStatus,
  getBookingDetail,
} = require('../controllers/adminController');
const { protect, adminOnly } = require('../middleware/auth');

const router = express.Router();

// All admin routes require auth + admin role
router.use(protect, adminOnly);

router.get('/bookings', getAllBookings);
router.get('/stats', getStats);
router.get('/bookings/:id', getBookingDetail);
router.patch('/bookings/:id/status', updateBookingStatus);

module.exports = router;
