import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import toast from 'react-hot-toast';
import './MyBookingsPage.css';

const STATUS_CONFIG = {
  pending: { label: 'Pending', color: '#F59E0B', bg: '#FEF3C7', icon: '⏳' },
  confirmed: { label: 'Confirmed', color: '#10B981', bg: '#D1FAE5', icon: '✅' },
  rejected: { label: 'Rejected', color: '#EF4444', bg: '#FEE2E2', icon: '❌' },
  cancelled: { label: 'Cancelled', color: '#6B7280', bg: '#F3F4F6', icon: '🚫' },
};

const LANG_FLAGS = {
  english: '🇬🇧',
  hindi: '🇮🇳',
  kannada: '🇮🇳',
  marathi: '🇮🇳',
  hinglish: '🇮🇳',
  unknown: '❓',
};

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const { on, off } = useSocket();

  useEffect(() => {
    fetchBookings();
  }, []);

  // Listen for real-time updates
  useEffect(() => {
    const handler = (data) => {
      setBookings((prev) =>
        prev.map((b) =>
          b.bookingId === data.bookingId
            ? {
                ...b,
                status: data.status,
                callLog: {
                  ...b.callLog,
                  callStatus: 'completed',
                  languageDetected: data.languageDetected,
                  callSummary: data.callSummary || b.callLog?.callSummary,
                },
              }
            : b
        )
      );
      toast.success(`Booking ${data.bookingId} ${data.status}!`);
    };

    on('booking-updated', handler);
    return () => off('booking-updated', handler);
  }, [on, off]);

  const fetchBookings = async () => {
    try {
      const res = await api.get('/bookings/my-bookings');
      setBookings(res.data.bookings);
    } catch (error) {
      toast.error('Failed to load bookings');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-state">
        <div className="spinner-large">⏳</div>
        <p>Loading your bookings...</p>
      </div>
    );
  }

  return (
    <div className="my-bookings fade-in">
      <div className="page-header">
        <h1>My Bookings</h1>
        <p>{bookings.length} booking{bookings.length !== 1 ? 's' : ''} found</p>
      </div>

      {bookings.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📋</div>
          <h3>No bookings yet</h3>
          <p>Head to the dashboard to book your first event!</p>
        </div>
      ) : (
        <div className="bookings-list">
          {bookings.map((booking) => {
            const status = STATUS_CONFIG[booking.status] || STATUS_CONFIG.pending;
            const isExpanded = expandedId === booking._id;

            return (
              <div key={booking._id} className="booking-card">
                <div className="booking-card-header" onClick={() => setExpandedId(isExpanded ? null : booking._id)}>
                  <div className="booking-card-left">
                    <div className="booking-service-badge">
                      {booking.service === 'balloon_decoration' ? '🎈' :
                       booking.service === 'wedding_planning' ? '💍' : '📸'}
                    </div>
                    <div>
                      <h3>{booking.serviceLabel}</h3>
                      <p className="booking-id">#{booking.bookingId}</p>
                    </div>
                  </div>

                  <div className="booking-card-right">
                    <span className="status-badge" style={{ color: status.color, background: status.bg }}>
                      {status.icon} {status.label}
                    </span>
                    <span className="expand-icon">{isExpanded ? '▲' : '▼'}</span>
                  </div>
                </div>

                <div className="booking-card-meta">
                  <span>📅 {new Date(booking.eventDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  <span>🕐 {booking.eventTime}</span>
                  <span>💰 ₹{booking.price?.toLocaleString('en-IN')}</span>
                  {booking.callLog?.languageDetected && booking.callLog.languageDetected !== 'unknown' && (
                    <span>{LANG_FLAGS[booking.callLog.languageDetected]} {booking.callLog.languageDetected}</span>
                  )}
                </div>

                {isExpanded && (
                  <div className="booking-card-details">
                    {booking.referenceImage?.url && (
                      <div className="detail-section">
                        <h4>Reference Image</h4>
                        <img src={booking.referenceImage.url} alt="Reference" className="reference-img" />
                      </div>
                    )}

                    {booking.requirements && (
                      <div className="detail-section">
                        <h4>Requirements</h4>
                        <p>{booking.requirements}</p>
                      </div>
                    )}

                    {booking.voiceRequirements && (
                      <div className="detail-section">
                        <h4>🎙️ Voice Requirements</h4>
                        <p>{booking.voiceRequirements}</p>
                      </div>
                    )}

                    {booking.callLog && (
                      <div className="detail-section call-log">
                        <h4>📞 Call Details</h4>
                        <div className="call-info">
                          <span>Status: <strong>{booking.callLog.callStatus || 'Not called yet'}</strong></span>
                          {booking.callLog.languageDetected && (
                            <span>Language: <strong>{LANG_FLAGS[booking.callLog.languageDetected]} {booking.callLog.languageDetected}</strong></span>
                          )}
                          {booking.callLog.duration && (
                            <span>Duration: <strong>{booking.callLog.duration}s</strong></span>
                          )}
                        </div>
                        {booking.callLog.callSummary && (
                          <p className="call-summary">{booking.callLog.callSummary}</p>
                        )}
                      </div>
                    )}

                    {booking.status === 'pending' && (
                      <div className="pending-notice">
                        <span>⏳</span>
                        <p>Our AI bot will call you at <strong>{booking.customerPhone}</strong> to confirm this booking.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
