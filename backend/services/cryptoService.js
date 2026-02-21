/**
 * Crypto service: RSA key generation, AES-256-GCM, and key wrapping.
 * Uses Node.js crypto module only. Server never sees plaintext message content.
 */
const crypto = require('crypto');
const config = require('../config');

const { aesKeyLength, ivLength, rsaKeySize, aesAlgorithm } = config.encryption;

/**
 * Generate RSA 2048 key pair (publicKey, privateKey in PEM format).
 */
function generateRsaKeyPair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: rsaKeySize,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  });
  return { publicKey, privateKey };
}

/**
 * Encrypt private key with user password (key derivation: scrypt).
 * Returns: { encryptedPrivateKey (base64), salt (base64), iv (base64) }.
 */
function encryptPrivateKeyWithPassword(privateKeyPem, password) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(ivLength);
  const key = crypto.scryptSync(password, salt, aesKeyLength);
  const cipher = crypto.createCipheriv(aesAlgorithm, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(privateKeyPem, 'utf8'),
    cipher.final()
  ]);
  const authTag = cipher.getAuthTag();
  const combined = Buffer.concat([encrypted, authTag]);
  return {
    encryptedPrivateKey: combined.toString('base64'),
    salt: salt.toString('base64'),
    iv: iv.toString('base64')
  };
}

/**
 * Decrypt private key with password (client-side only in real flow; here for testing).
 */
function decryptPrivateKeyWithPassword(encryptedPrivateKeyB64, saltB64, ivB64, password) {
  const salt = Buffer.from(saltB64, 'base64');
  const iv = Buffer.from(ivB64, 'base64');
  const key = crypto.scryptSync(password, salt, aesKeyLength);
  const combined = Buffer.from(encryptedPrivateKeyB64, 'base64');
  const authTag = combined.subarray(-16);
  const encrypted = combined.subarray(0, -16);
  const decipher = crypto.createDecipheriv(aesAlgorithm, key, iv);
  decipher.setAuthTag(authTag);
  return decipher.update(encrypted) + decipher.final('utf8');
}

/**
 * Generate random AES-256 key and IV for one-time message encryption.
 */
function generateAesKeyAndIv() {
  return {
    aesKey: crypto.randomBytes(aesKeyLength),
    iv: crypto.randomBytes(ivLength)
  };
}

/**
 * Encrypt plaintext with AES-256-GCM. Returns { ciphertext (base64), authTag (base64), iv (base64) }.
 */
function encryptWithAes(plaintext, aesKey, iv) {
  const cipher = crypto.createCipheriv(aesAlgorithm, aesKey, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final()
  ]);
  const authTag = cipher.getAuthTag();
  return {
    ciphertext: Buffer.concat([encrypted, authTag]).toString('base64'),
    iv: iv.toString('base64')
  };
}

/**
 * Decrypt ciphertext (client-side). Expects ciphertext base64 includes authTag at end.
 */
function decryptWithAes(ciphertextB64, aesKey, ivB64) {
  const iv = Buffer.from(ivB64, 'base64');
  const combined = Buffer.from(ciphertextB64, 'base64');
  const authTag = combined.subarray(-16);
  const encrypted = combined.subarray(0, -16);
  const decipher = crypto.createDecipheriv(aesAlgorithm, aesKey, iv);
  decipher.setAuthTag(authTag);
  return decipher.update(encrypted) + decipher.final('utf8');
}

/**
 * Encrypt AES key with receiver's RSA public key. Returns base64.
 */
function encryptAesKeyWithRsaPublic(aesKey, receiverPublicKeyPem) {
  const encrypted = crypto.publicEncrypt(
    {
      key: receiverPublicKeyPem,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256'
    },
    aesKey
  );
  return encrypted.toString('base64');
}

/**
 * Decrypt AES key with private key (client-side only).
 */
function decryptAesKeyWithRsaPrivate(encryptedAesKeyB64, privateKeyPem) {
  const buf = Buffer.from(encryptedAesKeyB64, 'base64');
  return crypto.privateDecrypt(
    {
      key: privateKeyPem,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256'
    },
    buf
  );
}

module.exports = {
  generateRsaKeyPair,
  encryptPrivateKeyWithPassword,
  decryptPrivateKeyWithPassword,
  generateAesKeyAndIv,
  encryptWithAes,
  decryptWithAes,
  encryptAesKeyWithRsaPublic,
  decryptAesKeyWithRsaPrivate
};
