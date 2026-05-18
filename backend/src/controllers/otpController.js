const twilio = require('twilio');
const User = require('../models/User');

// In-memory OTP store (bookingId → { otp, phone, expiresAt, data })
// In production use Redis, but this works perfectly for now
const otpStore = new Map();

const getTwilioClient = () => {
  const sid   = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token || sid === 'your_twilio_account_sid' || !sid.startsWith('AC')) return null;
  return twilio(sid, token);
};

const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString(); // 6-digit

// ─────────────────────────────────────────────────────────────
// SEND OTP
// POST /api/auth/send-otp
// ─────────────────────────────────────────────────────────────
exports.sendOTP = async (req, res) => {
  try {
    const { phone, name, email, password } = req.body;

    if (!phone) return res.status(400).json({ success: false, message: 'Phone number is required' });

    // Normalize phone — add +91 if not present
    let normalizedPhone = phone.trim().replace(/\s+/g, '');
    if (!normalizedPhone.startsWith('+')) {
      normalizedPhone = '+91' + normalizedPhone.replace(/^0/, '');
    }

    // Check if phone already registered
    const existingPhone = await User.findOne({ phone: normalizedPhone });
    if (existingPhone) {
      return res.status(400).json({ success: false, message: 'Phone number already registered' });
    }

    // Check if email already registered
    if (email) {
      const existingEmail = await User.findOne({ email });
      if (existingEmail) {
        return res.status(400).json({ success: false, message: 'Email already registered' });
      }
    }

    const otp = generateOTP();
    const key = normalizedPhone;

    // Store OTP with 10 min expiry
    otpStore.set(key, {
      otp,
      phone: normalizedPhone,
      name, email, password,
      expiresAt: Date.now() + 10 * 60 * 1000,
      attempts: 0,
    });

    const client = getTwilioClient();

    if (!client) {
      // Dev mode — log OTP to console
      console.log(`📱 DEV MODE OTP for ${normalizedPhone}: ${otp}`);
      return res.json({
        success: true,
        message: `OTP sent to ${normalizedPhone}`,
        devOtp: process.env.NODE_ENV === 'development' ? otp : undefined,
      });
    }

    // Send real SMS via Twilio
    await client.messages.create({
      body: `Your EventPro verification code is: ${otp}. Valid for 10 minutes. Do not share this code.`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: normalizedPhone,
    });

    console.log(`✅ OTP sent to ${normalizedPhone}`);
    res.json({ success: true, message: `OTP sent to ${normalizedPhone}` });

  } catch (error) {
    console.error('Send OTP error:', error.message);
    // If Twilio fails (unverified number in trial), still allow in dev
    if (error.code === 21608 || error.message.includes('unverified')) {
      const key = req.body.phone?.trim().replace(/\s+/g, '');
      const stored = otpStore.get(key) || otpStore.get('+91' + key?.replace(/^0/, ''));
      if (stored) {
        console.log(`📱 Twilio trial limit — DEV OTP for ${key}: ${stored.otp}`);
        return res.json({
          success: true,
          message: `OTP generated (Twilio trial mode)`,
          devOtp: stored.otp,
        });
      }
    }
    res.status(500).json({ success: false, message: 'Failed to send OTP. Please try again.' });
  }
};

// ─────────────────────────────────────────────────────────────
// VERIFY OTP + REGISTER
// POST /api/auth/verify-otp
// ─────────────────────────────────────────────────────────────
exports.verifyOTP = async (req, res) => {
  try {
    const { phone, otp } = req.body;

    if (!phone || !otp) {
      return res.status(400).json({ success: false, message: 'Phone and OTP are required' });
    }

    let normalizedPhone = phone.trim().replace(/\s+/g, '');
    if (!normalizedPhone.startsWith('+')) {
      normalizedPhone = '+91' + normalizedPhone.replace(/^0/, '');
    }

    const stored = otpStore.get(normalizedPhone);

    if (!stored) {
      return res.status(400).json({ success: false, message: 'OTP expired or not found. Please request a new one.' });
    }

    // Check expiry
    if (Date.now() > stored.expiresAt) {
      otpStore.delete(normalizedPhone);
      return res.status(400).json({ success: false, message: 'OTP has expired. Please request a new one.' });
    }

    // Check attempts (max 3)
    stored.attempts += 1;
    if (stored.attempts > 3) {
      otpStore.delete(normalizedPhone);
      return res.status(400).json({ success: false, message: 'Too many wrong attempts. Please request a new OTP.' });
    }

    // Verify OTP
    if (stored.otp !== otp.trim()) {
      return res.status(400).json({
        success: false,
        message: `Invalid OTP. ${3 - stored.attempts} attempts remaining.`,
      });
    }

    // OTP correct — create user
    otpStore.delete(normalizedPhone);

    const { name, email, password } = stored;

    const user = await User.create({
      name,
      email,
      password,
      phone: normalizedPhone,
      phoneVerified: true,
    });

    const jwt = require('jsonwebtoken');
    const secret = process.env.JWT_SECRET || 'eventpro_fallback_secret_key_2024';
    const token = jwt.sign({ id: user._id }, secret, { expiresIn: '7d' });

    console.log(`✅ User registered with verified phone: ${normalizedPhone}`);

    res.status(201).json({
      success: true,
      message: 'Phone verified and account created successfully!',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        phoneVerified: true,
      },
    });

  } catch (error) {
    console.error('Verify OTP error:', error.message);
    res.status(500).json({ success: false, message: 'Verification failed', error: error.message });
  }
};

// ─────────────────────────────────────────────────────────────
// RESEND OTP
// POST /api/auth/resend-otp
// ─────────────────────────────────────────────────────────────
exports.resendOTP = async (req, res) => {
  try {
    const { phone } = req.body;
    let normalizedPhone = phone.trim().replace(/\s+/g, '');
    if (!normalizedPhone.startsWith('+')) {
      normalizedPhone = '+91' + normalizedPhone.replace(/^0/, '');
    }

    const stored = otpStore.get(normalizedPhone);
    if (!stored) {
      return res.status(400).json({ success: false, message: 'Session expired. Please start registration again.' });
    }

    // Generate new OTP
    const newOtp = generateOTP();
    stored.otp = newOtp;
    stored.expiresAt = Date.now() + 10 * 60 * 1000;
    stored.attempts = 0;
    otpStore.set(normalizedPhone, stored);

    const client = getTwilioClient();
    if (!client) {
      console.log(`📱 DEV RESEND OTP for ${normalizedPhone}: ${newOtp}`);
      return res.json({ success: true, message: 'OTP resent', devOtp: process.env.NODE_ENV === 'development' ? newOtp : undefined });
    }

    await client.messages.create({
      body: `Your new EventPro verification code is: ${newOtp}. Valid for 10 minutes.`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: normalizedPhone,
    });

    res.json({ success: true, message: 'New OTP sent successfully' });
  } catch (error) {
    console.error('Resend OTP error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to resend OTP' });
  }
};
