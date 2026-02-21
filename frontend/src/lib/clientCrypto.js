/**
 * Client-side crypto: decrypt private key (scrypt + AES-256-GCM), RSA-OAEP decrypt AES key, AES-GCM decrypt message.
 * Uses Web Crypto API and scrypt-js to match server-side encryption.
 */

import scrypt from 'scrypt-js';

const AES_KEY_LENGTH = 32;
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;

/**
 * Derive key from password using scrypt (must match server).
 */
async function scryptKey(password, salt) {
  const passwordBytes = new TextEncoder().encode(password);
  const saltBytes = salt instanceof ArrayBuffer ? new Uint8Array(salt) : salt;
  const N = 16384, r = 8, p = 1;
  try {
    const key = await scrypt.scrypt(passwordBytes, saltBytes, N, r, p, AES_KEY_LENGTH);
    return key;
  } catch (err) {
    throw new Error('Key derivation failed');
  }
}

/**
 * Decrypt private key blob (encrypted with password on server).
 * Payload: { encryptedPrivateKey (base64), salt (base64), iv (base64) }
 */
export async function decryptPrivateKeyWithPassword(encryptedPrivateKeyB64, saltB64, ivB64, password) {
  const salt = Uint8Array.from(atob(saltB64), c => c.charCodeAt(0));
  const iv = Uint8Array.from(atob(ivB64), c => c.charCodeAt(0));
  const key = await scryptKey(password, salt);
  const combined = Uint8Array.from(atob(encryptedPrivateKeyB64), c => c.charCodeAt(0));
  const ciphertext = combined.slice(0, -AUTH_TAG_LENGTH);
  const authTag = combined.slice(-AUTH_TAG_LENGTH);

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'AES-GCM' },
    false,
    ['decrypt']
  );

  const decrypted = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv,
      tagLength: 128
    },
    cryptoKey,
    new Uint8Array([...ciphertext, ...authTag])
  );
  return new TextDecoder().decode(decrypted);
}

/**
 * Import PEM string to CryptoKey for RSA-OAEP decrypt.
 */
async function importPrivateKeyPem(pem) {
  const pemContents = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\s/g, '');
  const binary = Uint8Array.from(atob(pemContents), c => c.charCodeAt(0));
  return crypto.subtle.importKey(
    'pkcs8',
    binary,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['decrypt']
  );
}

/**
 * Decrypt AES key (base64) with RSA private key (PEM string).
 */
export async function decryptAesKeyWithPrivateKey(encryptedAesKeyB64, privateKeyPem) {
  const privateKey = await importPrivateKeyPem(privateKeyPem);
  const encrypted = Uint8Array.from(atob(encryptedAesKeyB64), c => c.charCodeAt(0));
  const decrypted = await crypto.subtle.decrypt(
    { name: 'RSA-OAEP' },
    privateKey,
    encrypted
  );
  return new Uint8Array(decrypted);
}

/**
 * Decrypt message (base64 ciphertext = encrypted + authTag) with AES key and iv (base64).
 */
export async function decryptMessageWithAes(ciphertextB64, aesKeyBytes, ivB64) {
  const iv = Uint8Array.from(atob(ivB64), c => c.charCodeAt(0));
  const combined = Uint8Array.from(atob(ciphertextB64), c => c.charCodeAt(0));
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    aesKeyBytes,
    { name: 'AES-GCM' },
    false,
    ['decrypt']
  );
  const decrypted = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv,
      tagLength: 128
    },
    cryptoKey,
    combined
  );
  return new TextDecoder().decode(decrypted);
}

/**
 * Full flow: decrypt one message for the current user (receiver).
 * privateKeyPem: in-memory decrypted private key.
 */
export async function decryptMessageForReceiver(message, privateKeyPem) {
  const { encrypted_message, encrypted_aes_key, iv, is_inbound } = message;
  if (!is_inbound) {
    return { plaintext: null, isInbound: false };
  }
  try {
    const aesKey = await decryptAesKeyWithPrivateKey(encrypted_aes_key, privateKeyPem);
    const plaintext = await decryptMessageWithAes(encrypted_message, aesKey, iv);
    return { plaintext, isInbound: true };
  } catch (e) {
    return { plaintext: '[Decryption failed]', isInbound: true };
  }
}
