/**
 * Auth controller: register (with RSA key pair + encrypted private key), login (JWT).
 */
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { supabase } = require('../config/supabase');
const config = require('../config');
const cryptoService = require('../services/cryptoService');

/**
 * POST /api/auth/register
 * Body: { username, email, password }
 * On success: create user, store public_key, return JWT + encrypted private key payload.
 */
async function register(req, res) {
  try {
    const { username, email, password } = req.body;

    const { data: byUsername } = await supabase
      .from('users')
      .select('id')
      .eq('username', username)
      .limit(1)
      .maybeSingle();
    const { data: byEmail } = await supabase
      .from('users')
      .select('id')
      .eq('email', email)
      .limit(1)
      .maybeSingle();

    if (byUsername || byEmail) {
      return res.status(409).json({ error: 'Username or email already in use' });
    }

    const password_hash = await bcrypt.hash(password, config.encryption.saltRounds);
    const { publicKey, privateKey } = cryptoService.generateRsaKeyPair();
    const { encryptedPrivateKey, salt, iv } = cryptoService.encryptPrivateKeyWithPassword(
      privateKey,
      password
    );

    const { data: user, error } = await supabase
      .from('users')
      .insert({
        username,
        email,
        password_hash,
        public_key: publicKey
      })
      .select('id, username, email, created_at')
      .single();

    if (error) {
      return res.status(500).json({ error: 'Registration failed', details: error.message });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, username: user.username },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    return res.status(201).json({
      message: 'Registered successfully',
      user: { id: user.id, username: user.username, email: user.email },
      token,
      encryptedPrivateKey: {
        encryptedPrivateKey,
        salt,
        iv
      }
    });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Registration failed' });
  }
}

/**
 * POST /api/auth/login
 * Body: { email, password }
 * Returns JWT. Client must have stored encrypted private key from registration;
 * for returning users without it, we could support a "recovery" flow (not in MVP).
 */
async function login(req, res) {
  try {
    const { email, password } = req.body;

    const { data: user, error } = await supabase
      .from('users')
      .select('id, username, email, password_hash, public_key')
      .eq('email', email)
      .single();

    if (error || !user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, username: user.username },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    return res.json({
      message: 'Login successful',
      user: { id: user.id, username: user.username, email: user.email },
      token
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Login failed' });
  }
}

module.exports = { register, login };
