import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import './AuthPages.css';
import './RegisterPage.css';

const STEPS = { FORM: 'form', OTP: 'otp', SUCCESS: 'success' };

export default function RegisterPage() {
  const [step, setStep] = useState(STEPS.FORM);
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', password: '' });
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [devOtp, setDevOtp] = useState(null);
  const otpRefs = useRef([]);
  const navigate = useNavigate();

  // Countdown timer for resend
  useEffect(() => {
    if (resendTimer > 0) {
      const t = setTimeout(() => setResendTimer(r => r - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [resendTimer]);

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  // Step 1 — Send OTP
  const handleSendOTP = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/send-otp', formData);
      toast.success(`OTP sent to ${formData.phone}!`);
      setStep(STEPS.OTP);
      setResendTimer(60);
      // Show dev OTP if in development
      if (res.data.devOtp) {
        setDevOtp(res.data.devOtp);
        toast(`Dev OTP: ${res.data.devOtp}`, { icon: '🔑', duration: 30000 });
      }
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  // OTP input handling
  const handleOtpChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    if (value && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setOtp(pasted.split(''));
      otpRefs.current[5]?.focus();
    }
  };

  // Step 2 — Verify OTP
  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    const otpString = otp.join('');
    if (otpString.length !== 6) {
      toast.error('Please enter the complete 6-digit OTP');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/auth/verify-otp', {
        phone: formData.phone,
        otp: otpString,
      });
      // Auto login after verification
      const { token, user } = res.data;
      localStorage.setItem('token', token);
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      toast.success(`🎉 Welcome, ${user.name}! Phone verified successfully!`);
      navigate('/dashboard');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Invalid OTP');
      // Clear OTP on wrong entry
      setOtp(['', '', '', '', '', '']);
      otpRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP
  const handleResend = async () => {
    if (resendTimer > 0) return;
    setLoading(true);
    try {
      const res = await api.post('/auth/resend-otp', { phone: formData.phone });
      toast.success('New OTP sent!');
      setResendTimer(60);
      setOtp(['', '', '', '', '', '']);
      otpRefs.current[0]?.focus();
      if (res.data.devOtp) {
        setDevOtp(res.data.devOtp);
        toast(`Dev OTP: ${res.data.devOtp}`, { icon: '🔑', duration: 30000 });
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to resend OTP');
    } finally {
      setLoading(false);
    }
  };

  // ── RENDER FORM STEP ──
  if (step === STEPS.FORM) {
    return (
      <div className="auth-page">
        <div className="auth-container fade-in">
          <div className="auth-header">
            <h1>🎉 EventPro</h1>
            <p>AI-Powered Event Management</p>
          </div>
          <form className="auth-form" onSubmit={handleSendOTP}>
            <h2>Create Account</h2>
            <p className="subtitle">We'll verify your phone number with an OTP</p>

            <div className="form-group">
              <label>Full Name</label>
              <input type="text" name="name" value={formData.name}
                onChange={handleChange} placeholder="John Doe" required />
            </div>

            <div className="form-group">
              <label>Email</label>
              <input type="email" name="email" value={formData.email}
                onChange={handleChange} placeholder="you@example.com" required />
            </div>

            <div className="form-group">
              <label>Phone Number <span className="otp-badge">OTP Verification</span></label>
              <div className="phone-input-wrap">
                <span className="phone-prefix">🇮🇳 +91</span>
                <input
                  type="tel" name="phone" value={formData.phone}
                  onChange={handleChange}
                  placeholder="9876543210"
                  pattern="[0-9]{10}"
                  maxLength="10"
                  required
                />
              </div>
              <small className="input-hint">📱 You'll receive a 6-digit OTP on this number</small>
            </div>

            <div className="form-group">
              <label>Password</label>
              <input type="password" name="password" value={formData.password}
                onChange={handleChange} placeholder="••••••••" minLength="6" required />
            </div>

            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? '📤 Sending OTP...' : '📱 Send OTP & Continue'}
            </button>

            <p className="auth-footer">
              Already have an account? <Link to="/login">Sign in</Link>
            </p>
          </form>
        </div>
      </div>
    );
  }

  // ── RENDER OTP STEP ──
  return (
    <div className="auth-page">
      <div className="auth-container fade-in">
        <div className="auth-header">
          <h1>🎉 EventPro</h1>
          <p>AI-Powered Event Management</p>
        </div>

        <form className="auth-form" onSubmit={handleVerifyOTP}>
          <div className="otp-icon">📱</div>
          <h2>Verify Your Phone</h2>
          <p className="subtitle">
            We sent a 6-digit OTP to<br />
            <strong>{formData.phone}</strong>
          </p>

          {/* OTP Input Boxes */}
          <div className="otp-boxes" onPaste={handleOtpPaste}>
            {otp.map((digit, i) => (
              <input
                key={i}
                ref={el => otpRefs.current[i] = el}
                type="text"
                inputMode="numeric"
                maxLength="1"
                value={digit}
                onChange={e => handleOtpChange(i, e.target.value)}
                onKeyDown={e => handleOtpKeyDown(i, e)}
                className={`otp-box ${digit ? 'filled' : ''}`}
                autoFocus={i === 0}
              />
            ))}
          </div>

          {/* Dev OTP hint */}
          {devOtp && (
            <div className="dev-otp-hint">
              🔑 Dev OTP: <strong>{devOtp}</strong>
              <small>(Twilio trial — showing for testing)</small>
            </div>
          )}

          <button type="submit" className="btn-primary" disabled={loading || otp.join('').length !== 6}>
            {loading ? '⏳ Verifying...' : '✅ Verify & Create Account'}
          </button>

          {/* Resend */}
          <div className="resend-section">
            {resendTimer > 0 ? (
              <p className="resend-timer">Resend OTP in <strong>{resendTimer}s</strong></p>
            ) : (
              <button type="button" className="resend-btn" onClick={handleResend} disabled={loading}>
                🔄 Resend OTP
              </button>
            )}
          </div>

          {/* Change number */}
          <button type="button" className="change-number-btn"
            onClick={() => { setStep(STEPS.FORM); setOtp(['','','','','','']); }}>
            ← Change phone number
          </button>
        </form>
      </div>
    </div>
  );
}
