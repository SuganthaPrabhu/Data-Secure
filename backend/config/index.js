/**
 * Central config: JWT secret, encryption defaults, env validation.
 */
require('dotenv').config();

const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  },
  encryption: {
    aesKeyLength: 32,
    ivLength: 16,
    rsaKeySize: 2048,
    aesAlgorithm: 'aes-256-gcm',
    saltRounds: 12
  },
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000'
};

if (!config.jwt.secret) {
  throw new Error('JWT_SECRET must be set in environment');
}

module.exports = config;
