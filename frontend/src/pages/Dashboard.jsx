import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { user, privateKeyPem } = useAuth();

  return (
    <div>
      <h1 className="page-title">Dashboard</h1>
      <div className="card">
        <p>Welcome, <strong>{user?.username}</strong>.</p>
        {privateKeyPem ? (
          <p className="success-msg">Private key is unlocked. You can decrypt incoming messages in Inbox.</p>
        ) : (
          <p className="error-msg">
            Private key not in memory. Log in again with your password to decrypt messages, or register from this device to receive an encrypted key.
          </p>
        )}
      </div>
      <div className="card" style={{ marginTop: '1rem' }}>
        <h2 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>Quick actions</h2>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          <li style={{ marginBottom: '0.5rem' }}><Link to="/send">Send a message</Link></li>
          <li><Link to="/inbox">Open inbox</Link></li>
        </ul>
      </div>
    </div>
  );
}
