const twilio = require('twilio');
const https = require('https');
const Booking = require('../models/Booking');
const { emitToAdmin } = require('../config/socket');

let twilioClient = null;

/**
 * Check if the APP_URL (ngrok tunnel) is reachable before making a real call.
 * Returns true if reachable, false otherwise.
 */
const isWebhookReachable = () => {
  return new Promise((resolve) => {
    const appUrl = process.env.APP_URL || '';
    if (!appUrl || appUrl.includes('localhost') || appUrl.includes('127.0.0.1')) {
      return resolve(false);
    }
    try {
      const url = new URL(`${appUrl}/health`);
      const req = https.get(
        { hostname: url.hostname, path: url.pathname, timeout: 4000 },
        (res) => resolve(res.statusCode < 500)
      );
      req.on('error', () => resolve(false));
      req.on('timeout', () => { req.destroy(); resolve(false); });
    } catch {
      resolve(false);
    }
  });
};

const getTwilioClient = () => {
  if (!twilioClient) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    const appUrl = process.env.APP_URL || 'http://localhost:5000';

    // Use simulation if:
    // - No credentials set
    // - Placeholder credentials
    // - Running on localhost (Twilio can't reach localhost)
    if (!sid || !token ||
        sid === 'your_twilio_account_sid' ||
        !sid.startsWith('AC') ||
        appUrl.includes('localhost') ||
        appUrl.includes('127.0.0.1')) {
      return null; // Use simulation
    }
    twilioClient = twilio(sid, token);
  }
  return twilioClient;
};

/**
 * Schedule a voice call after a delay
 */
const scheduleVoiceCall = (bookingId, delayMs = 30 * 1000) => {
  console.log(`📅 Voice call scheduled for booking ${bookingId} in ${delayMs / 1000}s`);

  setTimeout(async () => {
    console.log(`⏰ Timer fired! Initiating call for booking ${bookingId}...`);
    try {
      await initiateVoiceCall(bookingId);
    } catch (error) {
      console.error(`❌ Scheduled call failed for booking ${bookingId}:`, error.message);
    }
  }, delayMs);
};

/**
 * Initiate a Twilio voice call or simulate
 */
const initiateVoiceCall = async (bookingId) => {
  console.log(`📞 initiateVoiceCall called for: ${bookingId}`);

  const booking = await Booking.findById(bookingId);

  if (!booking) {
    console.error(`❌ Booking ${bookingId} not found in DB`);
    throw new Error(`Booking ${bookingId} not found`);
  }

  console.log(`📋 Booking found: ${booking.bookingId} | Status: ${booking.status}`);

  if (booking.status === 'confirmed' || booking.status === 'rejected') {
    console.log(`⏭️  Booking already resolved (${booking.status}). Skipping call.`);
    return;
  }

  const client = getTwilioClient();

  if (!client) {
    console.log(`🎭 Twilio not configured — SIMULATING call for booking ${booking.bookingId}`);
    await simulateCall(booking);
    return;
  }

  // Check if the webhook URL (ngrok) is actually reachable before calling
  const reachable = await isWebhookReachable();
  if (!reachable) {
    console.warn(`⚠️  APP_URL not reachable (ngrok down?) — falling back to simulation for ${booking.bookingId}`);
    await simulateCall(booking);
    return;
  }

  // Real Twilio call
  const customerPhone = booking.customerPhone;
  if (!customerPhone) {
    throw new Error('Customer phone number not available');
  }

  const appUrl = process.env.APP_URL || 'http://localhost:5000';
  const webhookUrl = `${appUrl}/api/voice/incoming/${bookingId}`;

  console.log(`📞 Making real Twilio call to ${customerPhone}`);

  try {
    const call = await client.calls.create({
      url: webhookUrl,
      to: customerPhone,
      from: process.env.TWILIO_PHONE_NUMBER,
      statusCallback: `${appUrl}/api/voice/status/${bookingId}`,
      statusCallbackMethod: 'POST',
      statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed'],
      timeout: 30,
    });

    await Booking.findByIdAndUpdate(bookingId, {
      'callLog.callSid': call.sid,
      'callLog.startedAt': new Date(),
      'callLog.callStatus': 'initiated',
      callAttempts: booking.callAttempts + 1,
    });

    console.log(`✅ Real call initiated: SID=${call.sid}`);

    emitToAdmin('call-initiated', {
      bookingId: booking.bookingId,
      customerName: booking.customerName,
      callSid: call.sid,
    });
  } catch (error) {
    console.error(`❌ Twilio call error:`, error.message);
    await Booking.findByIdAndUpdate(bookingId, {
      'callLog.callStatus': 'failed',
    });
    throw error;
  }
};

/**
 * Simulate a call for development/demo purposes
 */
const simulateCall = async (booking) => {
  console.log(`🎭 Starting simulation for booking ${booking.bookingId}...`);

  const languages = ['english', 'hindi', 'kannada', 'marathi'];
  const responses = ['confirmed', 'confirmed', 'confirmed', 'rejected']; // 75% confirm rate
  const randomLang = languages[Math.floor(Math.random() * languages.length)];
  const randomResponse = responses[Math.floor(Math.random() * responses.length)];
  const newStatus = randomResponse === 'confirmed' ? 'confirmed' : 'rejected';

  const transcript = [
    {
      speaker: 'bot',
      text: `Hello ${booking.customerName}, we are from Event Management Team confirming your ${booking.serviceLabel} booking.`,
      timestamp: new Date(),
    },
    {
      speaker: 'customer',
      text: randomLang === 'hindi'   ? 'Haan, confirm kar do' :
            randomLang === 'kannada' ? 'Howdu, confirm maadi' :
            randomLang === 'marathi' ? 'Ho, confirm kara' : 'Yes, please confirm',
      timestamp: new Date(Date.now() + 5000),
    },
    {
      speaker: 'bot',
      text: 'Thank you! Your booking has been confirmed. We will contact you closer to the event date.',
      timestamp: new Date(Date.now() + 10000),
    },
  ];

  await Booking.findByIdAndUpdate(booking._id, {
    status: newStatus,
    serviceLabel: booking.serviceLabel || Booking.getServiceLabel(booking.service),
    'callLog.callStatus': 'completed',
    'callLog.languageDetected': randomLang,
    'callLog.transcript': transcript,
    'callLog.callSummary': `Customer responded in ${randomLang}. Booking ${newStatus}.`,
    'callLog.startedAt': new Date(),
    'callLog.endedAt': new Date(Date.now() + 15000),
    'callLog.duration': 15,
    callAttempts: (booking.callAttempts || 0) + 1,
  });

  // Notify admin via socket
  emitToAdmin('booking-updated', {
    bookingId: booking.bookingId,
    customerName: booking.customerName,
    status: newStatus,
    languageDetected: randomLang,
    callSummary: `Customer responded in ${randomLang}. Booking ${newStatus}.`,
  });

  console.log(`✅ Simulated call DONE for booking ${booking.bookingId}: ${newStatus} (${randomLang})`);
};

module.exports = { scheduleVoiceCall, initiateVoiceCall, simulateCall };
