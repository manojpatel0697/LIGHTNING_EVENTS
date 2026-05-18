const express = require('express');
const twilio = require('twilio');
const VoiceResponse = twilio.twiml.VoiceResponse;
const Booking = require('../models/Booking');
const {
  analyzeCustomerSpeech,
  cleanTranscript,
  getBotResponse,
  generateGreeting,
} = require('../services/aiConversationService');
const { emitToAdmin } = require('../config/socket');
const { simulateCall } = require('../services/voiceCallService');

const router = express.Router();

// ── HELPERS ──
const getVoiceForLanguage = (lang) => 'Polly.Aditi';
const getTwilioLanguage = (lang) => {
  const map = { hindi:'hi-IN', kannada:'kn-IN', marathi:'mr-IN', hinglish:'hi-IN', english:'en-IN' };
  return map[lang] || 'en-IN';
};
const buildModSummary = (mods, summary) => {
  if (summary) return summary;
  const parts = [];
  if (mods?.date)         parts.push(`New date: ${mods.date}`);
  if (mods?.time)         parts.push(`New time: ${mods.time}`);
  if (mods?.location)     parts.push(`New location: ${mods.location}`);
  if (mods?.requirements) parts.push(`Requirements: ${mods.requirements}`);
  return parts.length > 0 ? parts.join(' | ') : 'Customer requested changes';
};
const appUrl = () => (process.env.APP_URL || 'http://localhost:5000').replace(/\/$/, '');

// ─────────────────────────────────────────────────────────────
// Manual trigger for testing
// POST /api/voice/trigger/:bookingId
// ─────────────────────────────────────────────────────────────
router.post('/trigger/:bookingId', async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.bookingId);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    console.log(`🔔 Manual trigger for ${booking.bookingId}`);
    await simulateCall(booking);
    res.json({ success: true, message: `Call simulated for ${booking.bookingId}` });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// ─────────────────────────────────────────────────────────────
// Initial call — Twilio webhook
// POST /api/voice/incoming/:bookingId
// ─────────────────────────────────────────────────────────────
router.all('/incoming/:bookingId', async (req, res) => {
  const { bookingId } = req.params;
  const twiml = new VoiceResponse();
  try {
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      twiml.say('Sorry, booking not found. Goodbye.');
      return res.type('text/xml').send(twiml.toString());
    }

    // Ensure serviceLabel is set (for old bookings created before the field existed)
    if (!booking.serviceLabel) {
      booking.serviceLabel = Booking.getServiceLabel(booking.service);
      await booking.save();
    }

    await Booking.findByIdAndUpdate(bookingId, {
      'callLog.callStatus': 'in-progress',
      'callLog.startedAt': new Date(),
    });

    const greetingText = generateGreeting(booking);
    await Booking.findByIdAndUpdate(bookingId, {
      $push: { 'callLog.transcript': { speaker: 'bot', text: greetingText, timestamp: new Date() } },
    });

    const gather = twiml.gather({
      input: 'speech',
      action: `${appUrl()}/api/voice/response/${bookingId}`,
      method: 'POST',
      speechTimeout: 'auto',
      language: 'en-IN',
      hints: 'yes no haan nahi ho howdu confirm cancel bilkul illa nako change modify date time location venue',
      timeout: 10,
      speechModel: 'phone_call',
      enhanced: 'true',
    });
    gather.say({ voice: 'Polly.Aditi', language: 'en-IN' }, greetingText);
    twiml.redirect(`${appUrl()}/api/voice/no-input/${bookingId}`);
    res.type('text/xml').send(twiml.toString());
  } catch (e) {
    console.error('Voice incoming error:', e);
    twiml.say('Sorry, there was an error. Goodbye.');
    res.type('text/xml').send(twiml.toString());
  }
});

// ─────────────────────────────────────────────────────────────
// Handle customer speech — fast unified Gemini analysis
// POST /api/voice/response/:bookingId
// ─────────────────────────────────────────────────────────────
router.post('/response/:bookingId', async (req, res) => {
  const { bookingId } = req.params;
  const rawSpeech = req.body.SpeechResult || '';
  const twiml = new VoiceResponse();

  try {
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      twiml.say('Booking not found. Goodbye.'); twiml.hangup();
      return res.type('text/xml').send(twiml.toString());
    }

    // Ensure serviceLabel is set
    if (!booking.serviceLabel) {
      booking.serviceLabel = Booking.getServiceLabel(booking.service);
      await booking.save();
    }

    console.log(`🎙️ [${booking.bookingId}] "${rawSpeech}"`);

    // Save customer speech immediately
    await Booking.findByIdAndUpdate(bookingId, {
      $push: { 'callLog.transcript': { speaker: 'customer', text: rawSpeech, timestamp: new Date() } },
    });

    // Single Gemini call — language + intent + modifications all at once
    const analysis = await analyzeCustomerSpeech(rawSpeech, {
      customerName: booking.customerName,
      serviceLabel: booking.serviceLabel,
      eventDate: new Date(booking.eventDate).toLocaleDateString('en-IN'),
      eventTime: booking.eventTime,
    });

    const { language, intent, modifications, summary } = analysis;
    console.log(`🌐 ${language} | 🧠 ${intent} | 📋 ${summary}`);

    const botText = getBotResponse(intent, language, {
      customerName: booking.customerName,
      serviceLabel: booking.serviceLabel,
    }, modifications);

    await Booking.findByIdAndUpdate(bookingId, {
      $push: { 'callLog.transcript': { speaker: 'bot', text: botText, timestamp: new Date() } },
    });

    const voice = getVoiceForLanguage(language);
    const lang  = getTwilioLanguage(language);

    if (intent === 'confirm') {
      await Booking.findByIdAndUpdate(bookingId, {
        status: 'confirmed',
        'callLog.languageDetected': language,
        'callLog.callSummary': summary || `Confirmed in ${language}`,
        voiceRequirements: modifications?.requirements || null,
      });
      twiml.say({ voice, language: lang }, botText);
      const g = twiml.gather({
        input: 'speech', action: `${appUrl()}/api/voice/requirements/${bookingId}`,
        method: 'POST', speechTimeout: 'auto', language: lang,
        speechModel: 'phone_call', enhanced: 'true', timeout: 8,
      });
      g.say({ voice, language: lang },
        language === 'hindi'   ? 'Koi additional requirements hain?' :
        language === 'kannada' ? 'Yaavude additional requirements ideeyaa?' :
        language === 'marathi' ? 'Kaahi additional requirements aahet kaa?' :
        'Do you have any additional requirements?'
      );
      twiml.redirect(`${appUrl()}/api/voice/end/${bookingId}`);
      emitToAdmin('booking-updated', {
        bookingId: booking.bookingId, customerName: booking.customerName,
        status: 'confirmed', languageDetected: language, callSummary: summary,
      });

    } else if (intent === 'reject') {
      await Booking.findByIdAndUpdate(bookingId, {
        status: 'rejected',
        'callLog.languageDetected': language,
        'callLog.callSummary': summary || `Rejected in ${language}`,
      });
      twiml.say({ voice, language: lang }, botText);
      twiml.hangup();
      emitToAdmin('booking-updated', {
        bookingId: booking.bookingId, customerName: booking.customerName,
        status: 'rejected', languageDetected: language, callSummary: summary,
      });

    } else if (intent === 'modify') {
      const modSummary = buildModSummary(modifications, summary);
      await Booking.findByIdAndUpdate(bookingId, {
        status: 'pending',
        'callLog.languageDetected': language,
        'callLog.callSummary': modSummary,
        voiceRequirements: modSummary,
        'requestedChanges.date': modifications?.date || null,
        'requestedChanges.time': modifications?.time || null,
        'requestedChanges.location': modifications?.location || null,
        'requestedChanges.requirements': modifications?.requirements || null,
        'requestedChanges.rawText': rawSpeech,
        'requestedChanges.requestedAt': new Date(),
      });
      twiml.say({ voice, language: lang }, botText);
      twiml.hangup();
      // Push to admin dashboard INSTANTLY
      emitToAdmin('booking-modification-requested', {
        bookingId: booking.bookingId,
        customerName: booking.customerName,
        customerPhone: booking.customerPhone,
        service: booking.serviceLabel,
        languageDetected: language,
        requestedChanges: modifications,
        summary: modSummary,
        rawSpeech,
        requestedAt: new Date().toISOString(),
      });
      console.log(`📋 Modification → admin: ${modSummary}`);

    } else {
      // Unclear — ask again
      await Booking.findByIdAndUpdate(bookingId, { 'callLog.languageDetected': language });
      const g = twiml.gather({
        input: 'speech', action: `${appUrl()}/api/voice/response/${bookingId}`,
        method: 'POST', speechTimeout: 'auto', language: lang,
        speechModel: 'phone_call', enhanced: 'true', timeout: 10,
      });
      g.say({ voice, language: lang }, botText);
      twiml.redirect(`${appUrl()}/api/voice/no-input/${bookingId}`);
    }

    res.type('text/xml').send(twiml.toString());
  } catch (e) {
    console.error('Voice response error:', e);
    twiml.say('Sorry, there was an error.'); twiml.hangup();
    res.type('text/xml').send(twiml.toString());
  }
});

// ─────────────────────────────────────────────────────────────
// Capture additional requirements
// POST /api/voice/requirements/:bookingId
// ─────────────────────────────────────────────────────────────
router.post('/requirements/:bookingId', async (req, res) => {
  const { bookingId } = req.params;
  const speechResult = req.body.SpeechResult || '';
  const twiml = new VoiceResponse();
  try {
    if (speechResult) {
      const cleaned = cleanTranscript(speechResult);
      const booking = await Booking.findById(bookingId);
      const lang = booking?.callLog?.languageDetected || 'english';
      await Booking.findByIdAndUpdate(bookingId, {
        voiceRequirements: cleaned,
        $push: { 'callLog.transcript': { speaker: 'customer', text: speechResult, timestamp: new Date() } },
      });
      if (booking) {
        emitToAdmin('booking-requirements-added', {
          bookingId: booking.bookingId, customerName: booking.customerName, requirements: cleaned,
        });
      }
      twiml.say({ voice: getVoiceForLanguage(lang), language: getTwilioLanguage(lang) },
        lang === 'hindi'   ? 'Shukriya! Requirements note ho gayi. Goodbye!' :
        lang === 'kannada' ? 'Dhanyavaadagalu! Requirements note aagide. Goodbye!' :
        lang === 'marathi' ? 'Dhanyawad! Requirements note keli. Goodbye!' :
        'Thank you! Requirements noted. Goodbye!'
      );
    }
    twiml.hangup();
    res.type('text/xml').send(twiml.toString());
  } catch (e) {
    twiml.hangup();
    res.type('text/xml').send(twiml.toString());
  }
});

// ─────────────────────────────────────────────────────────────
// No input / End / Status
// ─────────────────────────────────────────────────────────────
router.all('/no-input/:bookingId', (req, res) => {
  const twiml = new VoiceResponse();
  twiml.say({ voice: 'Polly.Aditi', language: 'en-IN' }, 'We did not receive your response. Our team will contact you shortly. Goodbye!');
  twiml.hangup();
  res.type('text/xml').send(twiml.toString());
});

router.all('/end/:bookingId', (req, res) => {
  const twiml = new VoiceResponse();
  twiml.say({ voice: 'Polly.Aditi', language: 'en-IN' }, 'Thank you. Goodbye!');
  twiml.hangup();
  res.type('text/xml').send(twiml.toString());
});

router.post('/status/:bookingId', async (req, res) => {
  const { bookingId } = req.params;
  const { CallStatus, CallDuration } = req.body;
  try {
    const update = { 'callLog.callStatus': CallStatus };
    if (CallStatus === 'completed') {
      update['callLog.endedAt'] = new Date();
      update['callLog.duration'] = parseInt(CallDuration || '0');
    }
    await Booking.findByIdAndUpdate(bookingId, update);
    console.log(`📊 Call [${bookingId}]: ${CallStatus}`);
  } catch (e) { console.error('Status callback error:', e); }
  res.sendStatus(200);
});

module.exports = router;
