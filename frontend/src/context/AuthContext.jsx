/**
 * Auth context: user, token, in-memory private key, login/register/logout.
 * Private key is decrypted from stored encrypted blob when user enters password (login/unlock).
 */
import React, { createContext, useContext, useState, useCallback } from 'react';
import {
  api,
  setToken,
  setUser,
  getUser,
  getToken,
  getStoredEncryptedPrivateKey,
  storeEncryptedPrivateKey
} from '../lib/api';
import { decryptPrivateKeyWithPassword } from '../lib/clientCrypto';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(() => getUser());
  const [token, setTokenState] = useState(() => getToken());
  const [privateKeyPem, setPrivateKeyPem] = useState(null);

  const register = useCallback(async (username, email, password) => {
    const data = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password })
    });
    setToken(data.token);
    setUser(data.user);
    setTokenState(data.token);
    setUserState(data.user);
    if (data.encryptedPrivateKey) {
      storeEncryptedPrivateKey(data.user.id, data.encryptedPrivateKey);
      const pem = await decryptPrivateKeyWithPassword(
        data.encryptedPrivateKey.encryptedPrivateKey,
        data.encryptedPrivateKey.salt,
        data.encryptedPrivateKey.iv,
        password
      );
      setPrivateKeyPem(pem);
    }
    return data;
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    setToken(data.token);
    setUser(data.user);
    setTokenState(data.token);
    setUserState(data.user);
    const stored = getStoredEncryptedPrivateKey(data.user.id);
    if (stored) {
      try {
        const pem = await decryptPrivateKeyWithPassword(
          stored.encryptedPrivateKey,
          stored.salt,
          stored.iv,
          password
        );
        setPrivateKeyPem(pem);
      } catch {
        setPrivateKeyPem(null);
      }
    } else {
      setPrivateKeyPem(null);
    }
    return data;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setTokenState(null);
    setUserState(null);
    setPrivateKeyPem(null);
  }, []);

  const unlockPrivateKey = useCallback(async (password) => {
    if (!user) return false;
    const stored = getStoredEncryptedPrivateKey(user.id);
    if (!stored) return false;
    try {
      const pem = await decryptPrivateKeyWithPassword(
        stored.encryptedPrivateKey,
        stored.salt,
        stored.iv,
        password
      );
      setPrivateKeyPem(pem);
      return true;
    } catch {
      return false;
    }
  }, [user]);

  const value = {
    user,
    token,
    isAuthenticated: !!token,
    privateKeyPem,
    register,
    login,
    logout,
    unlockPrivateKey
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
