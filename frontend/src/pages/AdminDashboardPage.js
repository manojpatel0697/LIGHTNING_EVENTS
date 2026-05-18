import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSocket } from '../context/SocketContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts';
import './AdminDashboardPage.css';

const STATUS_COLORS = {
  confirmed: '#10B981',
  rejected: '#EF4444',
  pending: '#F59E0B',
  cancelled: '#6B7280',
};

const LANG_COLORS = ['#6C63FF', '#FF6584', '#43D9AD', '#F59E0B', '#0EA5E9'];

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { on, off } = useSocket();

  useEffect(() => {
    fetchStats();
  }, []);

  // Real-time updates
  useEffect(() => {
    const handleNewBooking = (data) => {
      toast.success(`New booking: ${data.customerName} - ${data.service}`);
      fetchStats();
    };

    const handleBookingUpdated = (data) => {
      toast(`Booking ${data.bookingId} ${data.status}`, {
        icon: data.status === 'confirmed' ? '✅' : '❌',
      });
      fetchStats();
    };

    const handleModificationRequested = (data) => {
      toast(`⚠️ ${data.customerName} wants changes!\n${data.summary}`, {
        duration: 8000,
        icon: '📋',
        style: { background: '#FFF7ED', color: '#C2410C', border: '1px solid #F97316' },
      });
      fetchStats();
    };

    on('new-booking', handleNewBooking);
    on('booking-updated', handleBookingUpdated);
    on('booking-modification-requested', handleModificationRequested);

    return () => {
      off('new-booking', handleNewBooking);
      off('booking-updated', handleBookingUpdated);
      off('booking-modification-requested', handleModificationRequested);
    };
  }, [on, off]);

  const fetchStats = async () => {
    try {
      const res = await api.get('/admin/stats');
      setStats(res.data.stats);
    } catch (error) {
      toast.error('Failed to load stats');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="admin-loading">
        <div className="loading-spinner">⏳</div>
        <p>Loading dashboard...</p>
      </div>
    );
  }

  const pieData = [
    { name: 'Confirmed', value: stats?.confirmed || 0, color: STATUS_COLORS.confirmed },
    { name: 'Rejected', value: stats?.rejected || 0, color: STATUS_COLORS.rejected },
    { name: 'Pending', value: stats?.pending || 0, color: STATUS_COLORS.pending },
  ].filter((d) => d.value > 0);

  const serviceData = (stats?.byService || []).map((s) => ({
    name: s._id === 'balloon_decoration' ? 'Balloon' : s._id === 'wedding_planning' ? 'Wedding' : 'Photography',
    bookings: s.count,
    revenue: s.revenue,
  }));

  const langData = (stats?.languageStats || []).map((l, i) => ({
    name: l._id || 'unknown',
    value: l.count,
    color: LANG_COLORS[i % LANG_COLORS.length],
  }));

  return (
    <div className="admin-dashboard fade-in">
      <div className="admin-page-header">
        <div>
          <h1>Admin Dashboard</h1>
          <p>Real-time overview of all bookings and AI call interactions</p>
        </div>
        <button className="refresh-btn" onClick={fetchStats}>🔄 Refresh</button>
      </div>

      {/* Stats Cards */}
      <div className="stats-grid">
        <div className="stat-card total">
          <div className="stat-icon">📋</div>
          <div className="stat-info">
            <span className="stat-value">{stats?.total || 0}</span>
            <span className="stat-label">Total Bookings</span>
          </div>
        </div>
        <div className="stat-card confirmed">
          <div className="stat-icon">✅</div>
          <div className="stat-info">
            <span className="stat-value">{stats?.confirmed || 0}</span>
            <span className="stat-label">Confirmed</span>
          </div>
        </div>
        <div className="stat-card rejected">
          <div className="stat-icon">❌</div>
          <div className="stat-info">
            <span className="stat-value">{stats?.rejected || 0}</span>
            <span className="stat-label">Rejected</span>
          </div>
        </div>
        <div className="stat-card pending">
          <div className="stat-icon">⏳</div>
          <div className="stat-info">
            <span className="stat-value">{stats?.pending || 0}</span>
            <span className="stat-label">Pending</span>
          </div>
        </div>
        <div className="stat-card revenue">
          <div className="stat-icon">💰</div>
          <div className="stat-info">
            <span className="stat-value">₹{(stats?.totalRevenue || 0).toLocaleString('en-IN')}</span>
            <span className="stat-label">Total Revenue</span>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="charts-grid">
        {/* Booking Status Pie */}
        <div className="chart-card">
          <h3>Booking Status</h3>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                  {pieData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="no-data">No data yet</div>
          )}
        </div>

        {/* Service Bookings Bar */}
        <div className="chart-card">
          <h3>Bookings by Service</h3>
          {serviceData.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={serviceData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="bookings" fill="#6C63FF" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="no-data">No data yet</div>
          )}
        </div>

        {/* Language Distribution */}
        <div className="chart-card">
          <h3>Language Distribution</h3>
          {langData.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={langData} cx="50%" cy="50%" outerRadius={80} dataKey="value">
                  {langData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="no-data">No call data yet</div>
          )}
        </div>
      </div>

      {/* Recent Bookings */}
      <div className="recent-bookings-card">
        <div className="card-header">
          <h3>Recent Bookings</h3>
          <button className="view-all-btn" onClick={() => navigate('/admin/bookings')}>
            View All →
          </button>
        </div>

        {stats?.recentBookings?.length > 0 ? (
          <table className="bookings-table">
            <thead>
              <tr>
                <th>Booking ID</th>
                <th>Customer</th>
                <th>Service</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {stats.recentBookings.map((b) => (
                <tr key={b._id} onClick={() => navigate(`/admin/bookings/${b._id}`)} className="table-row-clickable">
                  <td><code>{b.bookingId}</code></td>
                  <td>{b.customerName}</td>
                  <td>{b.serviceLabel || b.service}</td>
                  <td>
                    <span className="status-pill" style={{ background: STATUS_COLORS[b.status] + '20', color: STATUS_COLORS[b.status] }}>
                      {b.status}
                    </span>
                  </td>
                  <td>{new Date(b.createdAt).toLocaleDateString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="no-data">No bookings yet</div>
        )}
      </div>
    </div>
  );
}
