import React from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="layout">
      <header className="layout-header">
        <NavLink to="/" className="logo">Data Secure</NavLink>
        <nav className="nav">
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/send">Send Message</NavLink>
          <NavLink to="/inbox">Inbox</NavLink>
        </nav>
        <div className="header-user">
          <span className="username">{user?.username}</span>
          <button type="button" className="btn" onClick={handleLogout}>Logout</button>
        </div>
      </header>
      <main className="layout-main">
        <Outlet />
      </main>
    </div>
  );
}
