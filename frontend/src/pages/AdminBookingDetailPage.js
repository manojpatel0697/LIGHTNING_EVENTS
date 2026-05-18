import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import './AdminBookingDetailPage.css';

const STATUS_CONFIG = {
  pending: { label: 'Pending', color: '#F59E0B', bg: '#FEF3C7' },
  confirmed: { label: 'Confirmed', color: '#10B981', bg: '#D1FAE5' },
  rejected: { label: 'Rejected', color: '#EF4444', bg: '#FEE2E2' },
  cancelled: { label: 'Cancelled', color: '#6B7280', bg: '#F3F4F6' },
};

const LANG_FLAGS = {
  english: '🇬🇧',
  hindi: '🇮🇳',
  kannada: '🇮🇳',
  marathi: '🇮🇳',
  hinglish: '🇮🇳',
  unknown: '❓',
};

export default function AdminBookingDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [newStatus, setNewStatus] = useState('');
  const [adminNotes, setAdminNotes] = useState('');

  useEffect(() => {
    fetchBooking();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const fetchBooking = async () => {
    try {
      const res = await api.get(`/admin/bookings/${id}`);
      setBooking(res.data.booking);
      setNewStatus(res.data.booking.status);
      setAdminNotes(res.data.booking.adminNotes || '');
    } catch (error) {
      toast.error('Failed to load booking');
      navigate('/admin/bookings');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async () => {
    setUpdating(true);
    try {
      await api.patch(`/admin/bookings/${id}/status`, { status: newStatus, adminNotes });
      toast.success('Booking updated successfully');
      fetchBooking();
    } catch (error) {
      toast.error('Failed to update booking');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return <div className="detail-loading">Loading booking details...</div>;
  }

  if (!booking) return null;

  const status = STATUS_CONFIG[booking.status] || STATUS_CONFIG.pending;

  return (
    <div className="booking-detail fade-in">
      <div className="detail-header">
        <button className="back-btn" onClick={() => navigate('/admin/bookings')}>← Back to Bookings</button>
        <div className="detail-title">
          <h1>Booking #{booking.bookingId}</h1>
          <span className="status-badge-large" style={{ color: status.color, background: status.bg }}>
            {status.label}
          </span>
        </div>
      </div>

      <div className="detail-grid">
        {/* Left Column */}
        <div className="detail-left">
          {/* Customer Info */}
          <div className="detail-card">
            <h3>👤 Customer Information</h3>
            <div className="info-grid">
              <div className="info-item">
                <label>Name</label>
                <value>{booking.customerName}</value>
              </div>
              <div className="info-item">
                <label>Email</label>
                <value>{booking.customerEmail}</value>
              </div>
              <div className="info-item">
                <label>Phone</label>
                <value>{booking.customerPhone}</value>
              </div>
            </div>
          </div>

          {/* Service Info */}
          <div className="detail-card">
            <h3>
              {booking.service === 'balloon_decoration' ? '🎈' :
               booking.service === 'wedding_planning' ? '💍' : '📸'}
              {' '}Service Details
            </h3>
            <div className="info-grid">
              <div className="info-item">
                <label>Service</label>
                <value>{booking.serviceLabel}</value>
              </div>
              <div className="info-item">
                <label>Price</label>
                <value className="price-value">₹{booking.price?.toLocaleString('en-IN')}</value>
              </div>
              <div className="info-item">
                <label>Event Date</label>
                <value>{new Date(booking.eventDate).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</value>
              </div>
              <div className="info-item">
                <label>Event Time</label>
                <value>{booking.eventTime}</value>
              </div>
              <div className="info-item">
                <label>Booked On</label>
                <value>{new Date(booking.createdAt).toLocaleString('en-IN')}</value>
              </div>
            </div>

            {booking.requirements && (
              <div className="requirements-box">
                <label>Requirements (Form)</label>
                <p>{booking.requirements}</p>
              </div>
            )}

            {booking.voiceRequirements && (
              <div className="requirements-box voice">
                <label>🎙️ Requirements (Voice)</label>
                <p>{booking.voiceRequirements}</p>
              </div>
            )}

            {/* Modification Requests from Customer */}
            {booking.requestedChanges && (booking.requestedChanges.date || booking.requestedChanges.time || booking.requestedChanges.location || booking.requestedChanges.requirements) && (
              <div className="requirements-box" style={{background:'#FFF7ED', border:'2px solid #F97316', borderRadius:'8px', padding:'16px', marginTop:'12px'}}>
                <label style={{color:'#C2410C', fontWeight:'800'}}>⚠️ Customer Requested Changes</label>
                {booking.requestedChanges.date && <p>📅 <strong>New Date:</strong> {booking.requestedChanges.date}</p>}
                {booking.requestedChanges.time && <p>🕐 <strong>New Time:</strong> {booking.requestedChanges.time}</p>}
                {booking.requestedChanges.location && <p>📍 <strong>New Location:</strong> {booking.requestedChanges.location}</p>}
                {booking.requestedChanges.requirements && <p>📝 <strong>Special Requirements:</strong> {booking.requestedChanges.requirements}</p>}
                {booking.requestedChanges.rawText && <p style={{fontSize:'0.8rem', color:'#6B7280', fontStyle:'italic'}}>🎙️ Customer said: "{booking.requestedChanges.rawText}"</p>}
                {booking.requestedChanges.requestedAt && <p style={{fontSize:'0.75rem', color:'#9CA3AF'}}>Requested at: {new Date(booking.requestedChanges.requestedAt).toLocaleString('en-IN')}</p>}
              </div>
            )}

            {booking.referenceImage?.url && (
              <div className="reference-image-section">
                <label>Reference Image</label>
                <img src={booking.referenceImage.url} alt="Reference" className="reference-img-large" />
              </div>
            )}
          </div>

          {/* Call Log */}
          {booking.callLog && (
            <div className="detail-card call-log-card">
              <h3>📞 AI Call Log</h3>
              <div className="call-meta">
                <div className="call-meta-item">
                  <label>Call Status</label>
                  <value className={`call-status ${booking.callLog.callStatus}`}>
                    {booking.callLog.callStatus || 'Not initiated'}
                  </value>
                </div>
                {booking.callLog.languageDetected && (
                  <div className="call-meta-item">
                    <label>Language Detected</label>
                    <value>
                      {LANG_FLAGS[booking.callLog.languageDetected]} {booking.callLog.languageDetected}
                    </value>
                  </div>
                )}
                {booking.callLog.duration && (
                  <div className="call-meta-item">
                    <label>Duration</label>
                    <value>{booking.callLog.duration} seconds</value>
                  </div>
                )}
                {booking.callLog.startedAt && (
                  <div className="call-meta-item">
                    <label>Called At</label>
                    <value>{new Date(booking.callLog.startedAt).toLocaleString('en-IN')}</value>
                  </div>
                )}
              </div>

              {booking.callLog.callSummary && (
                <div className="call-summary-box">
                  <label>Call Summary</label>
                  <p>{booking.callLog.callSummary}</p>
                </div>
              )}

              {booking.callLog.transcript?.length > 0 && (
                <div className="transcript-section">
                  <label>Conversation Transcript</label>
                  <div className="transcript">
                    {booking.callLog.transcript.map((entry, i) => (
                      <div key={i} className={`transcript-entry ${entry.speaker}`}>
                        <span className="speaker-label">
                          {entry.speaker === 'bot' ? '🤖 Bot' : '👤 Customer'}
                        </span>
                        <p>{entry.text}</p>
                        <small>{new Date(entry.timestamp).toLocaleTimeString('en-IN')}</small>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column - Admin Actions */}
        <div className="detail-right">
          <div className="detail-card admin-actions-card">
            <h3>⚙️ Admin Actions</h3>

            <div className="form-group">
              <label>Update Status</label>
              <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
                <option value="pending">⏳ Pending</option>
                <option value="confirmed">✅ Confirmed</option>
                <option value="rejected">❌ Rejected</option>
                <option value="cancelled">🚫 Cancelled</option>
              </select>
            </div>

            <div className="form-group">
              <label>Admin Notes</label>
              <textarea
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Add internal notes about this booking..."
                rows={4}
              />
            </div>

            <button
              className="update-btn"
              onClick={handleUpdateStatus}
              disabled={updating}
            >
              {updating ? 'Updating...' : '💾 Save Changes'}
            </button>
          </div>

          {/* Quick Stats */}
          <div className="detail-card quick-stats">
            <h3>📊 Quick Info</h3>
            <div className="quick-stat-item">
              <span>Booking ID</span>
              <code>{booking.bookingId}</code>
            </div>
            <div className="quick-stat-item">
              <span>Call Attempts</span>
              <strong>{booking.callAttempts || 0}</strong>
            </div>
            <div className="quick-stat-item">
              <span>Current Status</span>
              <span className="status-pill" style={{ color: status.color, background: status.bg }}>
                {status.label}
              </span>
            </div>
            {booking.callScheduledAt && (
              <div className="quick-stat-item">
                <span>Call Scheduled</span>
                <strong>{new Date(booking.callScheduledAt).toLocaleTimeString('en-IN')}</strong>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
