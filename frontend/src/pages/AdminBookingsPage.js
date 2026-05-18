import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSocket } from '../context/SocketContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import './AdminBookingsPage.css';

const STATUS_CONFIG = {
  pending: { label: 'Pending', color: '#F59E0B', bg: '#FEF3C7' },
  confirmed: { label: 'Confirmed', color: '#10B981', bg: '#D1FAE5' },
  rejected: { label: 'Rejected', color: '#EF4444', bg: '#FEE2E2' },
  cancelled: { label: 'Cancelled', color: '#6B7280', bg: '#F3F4F6' },
};

const LANG_FLAGS = {
  english: '🇬🇧 English',
  hindi: '🇮🇳 Hindi',
  kannada: '🇮🇳 Kannada',
  marathi: '🇮🇳 Marathi',
  hinglish: '🇮🇳 Hinglish',
  unknown: '❓ Unknown',
};

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ service: '', status: '', date: '' });
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const navigate = useNavigate();
  const { on, off } = useSocket();

  const fetchBookings = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 15 });
      if (filters.service) params.append('service', filters.service);
      if (filters.status) params.append('status', filters.status);
      if (filters.date) params.append('date', filters.date);

      const res = await api.get(`/admin/bookings?${params}`);
      setBookings(res.data.bookings);
      setPagination({ page: res.data.page, pages: res.data.pages, total: res.data.total });
    } catch (error) {
      toast.error('Failed to load bookings');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchBookings(1);
  }, [fetchBookings]);

  // Real-time updates
  useEffect(() => {
    const handler = () => fetchBookings(pagination.page);
    on('new-booking', handler);
    on('booking-updated', handler);
    return () => {
      off('new-booking', handler);
      off('booking-updated', handler);
    };
  }, [on, off, fetchBookings, pagination.page]);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const clearFilters = () => {
    setFilters({ service: '', status: '', date: '' });
  };

  return (
    <div className="admin-bookings fade-in">
      <div className="admin-page-header">
        <div>
          <h1>All Bookings</h1>
          <p>{pagination.total} total bookings</p>
        </div>
      </div>

      {/* Filters */}
      <div className="filters-bar">
        <select value={filters.service} onChange={(e) => handleFilterChange('service', e.target.value)}>
          <option value="">All Services</option>
          <option value="balloon_decoration">🎈 Balloon Decoration</option>
          <option value="wedding_planning">💍 Wedding Planning</option>
          <option value="photography">📸 Photography</option>
        </select>

        <select value={filters.status} onChange={(e) => handleFilterChange('status', e.target.value)}>
          <option value="">All Statuses</option>
          <option value="pending">⏳ Pending</option>
          <option value="confirmed">✅ Confirmed</option>
          <option value="rejected">❌ Rejected</option>
          <option value="cancelled">🚫 Cancelled</option>
        </select>

        <input
          type="date"
          value={filters.date}
          onChange={(e) => handleFilterChange('date', e.target.value)}
          placeholder="Filter by date"
        />

        {(filters.service || filters.status || filters.date) && (
          <button className="clear-filters-btn" onClick={clearFilters}>✕ Clear</button>
        )}
      </div>

      {/* Table */}
      {loading ? (
        <div className="table-loading">Loading bookings...</div>
      ) : bookings.length === 0 ? (
        <div className="empty-table">
          <p>No bookings found</p>
        </div>
      ) : (
        <>
          <div className="bookings-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Booking ID</th>
                  <th>Customer</th>
                  <th>Service</th>
                  <th>Image</th>
                  <th>Price</th>
                  <th>Event Date</th>
                  <th>Status</th>
                  <th>Language</th>
                  <th>Call Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((booking) => {
                  const status = STATUS_CONFIG[booking.status] || STATUS_CONFIG.pending;
                  return (
                    <tr key={booking._id}>
                      <td><code className="booking-code">{booking.bookingId}</code></td>
                      <td>
                        <div className="customer-cell">
                          <strong>{booking.customerName}</strong>
                          <small>{booking.customerPhone}</small>
                        </div>
                      </td>
                      <td>
                        <span className="service-tag">
                          {booking.service === 'balloon_decoration' ? '🎈' :
                           booking.service === 'wedding_planning' ? '💍' : '📸'}
                          {' '}{booking.serviceLabel}
                        </span>
                      </td>
                      <td>
                        {booking.referenceImage?.url ? (
                          <img src={booking.referenceImage.url} alt="ref" className="thumb-img" />
                        ) : (
                          <span className="no-image">—</span>
                        )}
                      </td>
                      <td><strong>₹{booking.price?.toLocaleString('en-IN')}</strong></td>
                      <td>{new Date(booking.eventDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                      <td>
                        <span className="status-badge-table" style={{ color: status.color, background: status.bg }}>
                          {status.label}
                        </span>
                      </td>
                      <td>
                        <span className="lang-tag">
                          {LANG_FLAGS[booking.callLog?.languageDetected] || '—'}
                        </span>
                      </td>
                      <td>
                        <span className={`call-status-tag ${booking.callLog?.callStatus || 'none'}`}>
                          {booking.callLog?.callStatus || 'Not called'}
                        </span>
                      </td>
                      <td>
                        <button
                          className="view-btn"
                          onClick={() => navigate(`/admin/bookings/${booking._id}`)}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="pagination">
              <button
                disabled={pagination.page === 1}
                onClick={() => fetchBookings(pagination.page - 1)}
              >
                ← Prev
              </button>
              <span>Page {pagination.page} of {pagination.pages}</span>
              <button
                disabled={pagination.page === pagination.pages}
                onClick={() => fetchBookings(pagination.page + 1)}
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
