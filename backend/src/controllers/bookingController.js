const { validationResult } = require('express-validator');
const Booking = require('../models/Booking');
const { scheduleVoiceCall } = require('../services/voiceCallService');
const { emitToAdmin } = require('../config/socket');

const SERVICE_PRICES = {
  balloon_decoration: 5000,
  wedding_planning: 15000,
  photography: 20000,
};

// @desc    Create a new booking
// @route   POST /api/bookings
// @access  Private
exports.createBooking = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { service, price, requirements, eventDate, eventTime, referenceImage } = req.body;

    // Validate price matches service
    const expectedPrice = SERVICE_PRICES[service];
    if (price < expectedPrice) {
      return res.status(400).json({
        success: false,
        message: `Minimum price for ${service} is ₹${expectedPrice}`,
      });
    }

    // Create booking
    const booking = await Booking.create({
      customer: req.user._id,
      customerName: req.user.name,
      customerPhone: req.user.phone,
      customerEmail: req.user.email,
      service,
      price,
      requirements,
      eventDate,
      eventTime,
      referenceImage: referenceImage || {},
      callScheduledAt: new Date(Date.now() + 30 * 1000), // 30 seconds from now
    });

    // Schedule voice call after 30 seconds
    scheduleVoiceCall(booking._id, 30 * 1000);

    // Notify admin via socket
    emitToAdmin('new-booking', {
      bookingId: booking.bookingId,
      customerName: booking.customerName,
      service: booking.serviceLabel,
      status: booking.status,
      createdAt: booking.createdAt,
    });

    res.status(201).json({
      success: true,
      message: 'Booking created successfully! You will receive a confirmation call in 30 seconds.',
      booking,
    });
  } catch (error) {
    console.error('Create booking error:', error);
    res.status(500).json({ success: false, message: 'Failed to create booking', error: error.message });
  }
};

// @desc    Get current user's bookings
// @route   GET /api/bookings/my-bookings
// @access  Private
exports.getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ customer: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, count: bookings.length, bookings });
  } catch (error) {
    console.error('Get my bookings error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch bookings', error: error.message });
  }
};

// @desc    Get single booking by ID
// @route   GET /api/bookings/:id
// @access  Private
exports.getBookingById = async (req, res) => {
  try {
    const booking = await Booking.findOne({
      _id: req.params.id,
      customer: req.user._id,
    });

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    res.json({ success: true, booking });
  } catch (error) {
    console.error('Get booking error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch booking', error: error.message });
  }
};
