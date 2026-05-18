const Booking = require('../models/Booking');
const User = require('../models/User');

// @desc    Get all bookings with filters
// @route   GET /api/admin/bookings
// @access  Admin
exports.getAllBookings = async (req, res) => {
  try {
    const { service, status, date, page = 1, limit = 20 } = req.query;

    const filter = {};
    if (service) filter.service = service;
    if (status) filter.status = status;
    if (date) {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);
      filter.createdAt = { $gte: start, $lte: end };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const total = await Booking.countDocuments(filter);

    const bookings = await Booking.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate('customer', 'name email phone')
      .lean();

    res.json({
      success: true,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      bookings,
    });
  } catch (error) {
    console.error('Admin get bookings error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch bookings', error: error.message });
  }
};

// @desc    Get dashboard stats
// @route   GET /api/admin/stats
// @access  Admin
exports.getStats = async (req, res) => {
  try {
    const [total, confirmed, rejected, pending, byService] = await Promise.all([
      Booking.countDocuments(),
      Booking.countDocuments({ status: 'confirmed' }),
      Booking.countDocuments({ status: 'rejected' }),
      Booking.countDocuments({ status: 'pending' }),
      Booking.aggregate([
        { $group: { _id: '$service', count: { $sum: 1 }, revenue: { $sum: '$price' } } },
      ]),
    ]);

    // Recent bookings (last 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const recentBookings = await Booking.find({ createdAt: { $gte: sevenDaysAgo } })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('bookingId customerName service status createdAt')
      .lean();

    // Language distribution
    const languageStats = await Booking.aggregate([
      { $match: { 'callLog.languageDetected': { $exists: true } } },
      { $group: { _id: '$callLog.languageDetected', count: { $sum: 1 } } },
    ]);

    res.json({
      success: true,
      stats: {
        total,
        confirmed,
        rejected,
        pending,
        byService,
        recentBookings,
        languageStats,
        totalRevenue: await Booking.aggregate([
          { $match: { status: 'confirmed' } },
          { $group: { _id: null, total: { $sum: '$price' } } },
        ]).then((r) => (r[0] ? r[0].total : 0)),
      },
    });
  } catch (error) {
    console.error('Admin stats error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch stats', error: error.message });
  }
};

// @desc    Get single booking detail
// @route   GET /api/admin/bookings/:id
// @access  Admin
exports.getBookingDetail = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('customer', 'name email phone')
      .lean();

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    res.json({ success: true, booking });
  } catch (error) {
    console.error('Admin get booking detail error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch booking', error: error.message });
  }
};

// @desc    Update booking status
// @route   PATCH /api/admin/bookings/:id/status
// @access  Admin
exports.updateBookingStatus = async (req, res) => {
  try {
    const { status, adminNotes } = req.body;

    if (!['pending', 'confirmed', 'rejected', 'cancelled'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const booking = await Booking.findByIdAndUpdate(
      req.params.id,
      { status, adminNotes },
      { new: true }
    );

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    res.json({ success: true, message: 'Status updated', booking });
  } catch (error) {
    console.error('Admin update status error:', error);
    res.status(500).json({ success: false, message: 'Failed to update status', error: error.message });
  }
};
