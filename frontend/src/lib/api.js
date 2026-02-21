/**
 * API client: base URL and auth header from token.
 */

const getBaseUrl = () => {
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL.trim().replace(/\/$/, '');
  return '';
};

export function getAuthHeader() {
  const token = localStorage.getItem('data_secure_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function api(path, options = {}) {
  const base = getBaseUrl();
  const url = path.startsWith('http') ? path : `${base}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    ...getAuthHeader(),
    ...options.headers
  };
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || `HTTP ${res.status}`);
  }
  return data;
}

export function setToken(token) {
  if (token) localStorage.setItem('data_secure_token', token);
  else localStorage.removeItem('data_secure_token');
}

export function getToken() {
  return localStorage.getItem('data_secure_token');
}

export function setUser(user) {
  if (user) localStorage.setItem('data_secure_user', JSON.stringify(user));
  else localStorage.removeItem('data_secure_user');
}

export function getUser() {
  const s = localStorage.getItem('data_secure_user');
  return s ? JSON.parse(s) : null;
}

export function storeEncryptedPrivateKey(userId, payload) {
  const key = `data_secure_encrypted_key_${userId}`;
  localStorage.setItem(key, JSON.stringify(payload));
}

export function getStoredEncryptedPrivateKey(userId) {
  const key = `data_secure_encrypted_key_${userId}`;
  const s = localStorage.getItem(key);
  return s ? JSON.parse(s) : null;
}
