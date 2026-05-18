const mongoose = require('mongoose');

const callLogSchema = new mongoose.Schema({
  callSid: String,
  startedAt: Date,
  endedAt: Date,
  duration: Number, // seconds
  languageDetected: {
    type: String,
    enum: ['english', 'hindi', 'kannada', 'marathi', 'hinglish', 'unknown'],
    default: 'unknown',
  },
  transcript: [
    {
      speaker: { type: String, enum: ['bot', 'customer'] },
      text: String,
      timestamp: Date,
    },
  ],
  callSummary: String,
  extraRequirementsFromCall: String,
  callStatus: {
    type: String,
    enum: ['initiated', 'ringing', 'in-progress', 'completed', 'failed', 'no-answer', 'busy'],
  },
});

const bookingSchema = new mongoose.Schema(
  {
    bookingId: {
      type: String,
      unique: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    customerName: String,
    customerPhone: String,
    customerEmail: String,

    // Service details
    service: {
      type: String,
      enum: ['balloon_decoration', 'wedding_planning', 'photography'],
      required: [true, 'Service type is required'],
    },
    serviceLabel: String,
    price: {
      type: Number,
      required: true,
    },

    // Booking details
    referenceImage: {
      url: String,
      publicId: String,
    },
    requirements: {
      type: String,
      trim: true,
      maxlength: [1000, 'Requirements cannot exceed 1000 characters'],
    },
    eventDate: {
      type: Date,
      required: [true, 'Event date is required'],
    },
    eventTime: {
      type: String,
      required: [true, 'Event time is required'],
    },

    // Status
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'rejected', 'cancelled'],
      default: 'pending',
    },

    // Voice call
    callScheduledAt: Date,
    callAttempts: { type: Number, default: 0 },
    callLog: callLogSchema,

    // Extra requirements captured from voice
    voiceRequirements: String,

    // Requested changes from customer during call
    requestedChanges: {
      date: String,
      time: String,
      location: String,
      requirements: String,
      rawText: String,
      requestedAt: Date,
    },

    // Admin notes
    adminNotes: String,
  },
  { timestamps: true }
);

// Auto-generate bookingId
bookingSchema.pre('save', async function (next) {
  if (!this.bookingId) {
    const count = await mongoose.model('Booking').countDocuments();
    this.bookingId = `EVT${String(count + 1).padStart(6, '0')}`;
  }

  // Set service label
  const labels = {
    balloon_decoration: 'Balloon Decoration',
    wedding_planning: 'Wedding Planning',
    photography: 'Photography',
  };
  this.serviceLabel = labels[this.service];

  next();
});

// Helper to get service label (used in findByIdAndUpdate contexts)
bookingSchema.statics.getServiceLabel = function (service) {
  const labels = {
    balloon_decoration: 'Balloon Decoration',
    wedding_planning: 'Wedding Planning',
    photography: 'Photography',
  };
  return labels[service] || service;
};

module.exports = mongoose.model('Booking', bookingSchema);
