import React, { useState, useEffect } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { decryptMessageForReceiver } from '../lib/clientCrypto';

export default function Inbox() {
  const { privateKeyPem } = useAuth();
  const [messages, setMessages] = useState([]);
  const [decrypted, setDecrypted] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api('/api/messages');
        if (!cancelled) setMessages(data.messages || []);
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!privateKeyPem || messages.length === 0) return;
    let cancelled = false;
    (async () => {
      const next = {};
      for (const m of messages) {
        if (!m.is_inbound) {
          next[m.id] = '(sent by you)';
          continue;
        }
        try {
          const { plaintext } = await decryptMessageForReceiver(m, privateKeyPem);
          if (!cancelled) next[m.id] = plaintext ?? '(not for you or decrypt failed)';
        } catch {
          if (!cancelled) next[m.id] = '[Decryption error]';
        }
      }
      if (!cancelled) setDecrypted((prev) => ({ ...prev, ...next }));
    })();
    return () => { cancelled = true; };
  }, [privateKeyPem, messages]);

  if (loading) return <p>Loading messages…</p>;
  if (error) return <p className="error-msg">{error}</p>;

  return (
    <div>
      <h1 className="page-title">Inbox</h1>
      <p className="text-secondary" style={{ marginBottom: '1rem' }}>
        Encrypted payloads are fetched from the server; decryption happens in your browser. Check the Network tab to see only encrypted_message and encrypted_aes_key.
      </p>
      {messages.length === 0 ? (
        <div className="card">No messages yet.</div>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {messages.map((m) => (
            <li key={m.id} className="card" style={{ marginBottom: '0.75rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <span>
                  {m.is_inbound ? 'From' : 'To'}: <strong>{m.is_inbound ? m.sender_username : m.receiver_username}</strong>
                </span>
                <span className="mono text-secondary" style={{ fontSize: '0.8rem' }}>
                  {new Date(m.created_at).toLocaleString()}
                </span>
              </div>
              <div style={{ wordBreak: 'break-word' }}>
                {m.is_inbound && decrypted[m.id] !== undefined
                  ? decrypted[m.id]
                  : m.is_inbound
                    ? 'Decrypting…'
                    : '(sent by you)'}
              </div>
              <details style={{ marginTop: '0.5rem' }}>
                <summary className="mono" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>Show encrypted (demo)</summary>
                <pre className="mono" style={{ fontSize: '0.7rem', overflow: 'auto', marginTop: '0.25rem' }}>
                  encrypted_message: {m.encrypted_message?.slice(0, 80)}…
                  {'\n'}encrypted_aes_key: {m.encrypted_aes_key?.slice(0, 80)}…
                </pre>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
