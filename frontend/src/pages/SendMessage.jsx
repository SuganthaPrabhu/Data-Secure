import React, { useState, useEffect } from 'react';
import { api } from '../lib/api';

export default function SendMessage() {
  const [users, setUsers] = useState([]);
  const [receiverId, setReceiverId] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api('/api/users');
        if (!cancelled) setUsers(data.users || []);
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoadingUsers(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      await api('/api/messages/send', {
        method: 'POST',
        body: JSON.stringify({ receiver_id: receiverId, message: message.trim() })
      });
      setSuccess('Message sent. It is stored encrypted; only the receiver can decrypt it.');
      setMessage('');
    } catch (err) {
      setError(err.message || 'Failed to send');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="page-title">Send Message</h1>
      <div className="card">
        <p className="text-secondary" style={{ marginBottom: '1rem' }}>
          Message is encrypted with a random AES-256 key; the key is encrypted with the receiver&apos;s public RSA key. The server never sees the plaintext.
        </p>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="receiver">Receiver</label>
            <select
              id="receiver"
              className="input"
              value={receiverId}
              onChange={(e) => setReceiverId(e.target.value)}
              required
              disabled={loadingUsers}
            >
              <option value="">Select user</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.username}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="message">Message</label>
            <textarea
              id="message"
              className="input"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Plaintext here; encryption happens on the server before storage."
              required
              maxLength={10000}
            />
          </div>
          {error && <p className="error-msg">{error}</p>}
          {success && <p className="success-msg">{success}</p>}
          <button type="submit" className="btn btn-primary" disabled={loading || !receiverId}>
            {loading ? 'Sending…' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  );
}
