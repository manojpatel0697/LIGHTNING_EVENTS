import React from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { FiGrid, FiList, FiLogOut, FiWifi, FiWifiOff } from 'react-icons/fi';
import toast from 'react-hot-toast';
import './Layout.css';

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { connected } = useSocket();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    toast.success('Logged out');
    navigate('/login');
  };

  return (
    <div className="layout admin-layout">
      <nav className="navbar admin-navbar">
        <div className="navbar-brand">
          <span className="brand-icon">👑</span>
          <span className="brand-name">Admin Panel</span>
        </div>

        <div className="navbar-links">
          <NavLink to="/admin" end className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            <FiGrid /> Dashboard
          </NavLink>
          <NavLink to="/admin/bookings" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            <FiList /> All Bookings
          </NavLink>
        </div>

        <div className="navbar-user">
          <span className={`connection-status ${connected ? 'connected' : 'disconnected'}`}>
            {connected ? <FiWifi /> : <FiWifiOff />}
            {connected ? 'Live' : 'Offline'}
          </span>
          <div className="user-avatar admin-avatar">{user?.name?.charAt(0).toUpperCase()}</div>
          <span className="user-name">{user?.name}</span>
          <button className="logout-btn" onClick={handleLogout} title="Logout">
            <FiLogOut />
          </button>
        </div>
      </nav>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
