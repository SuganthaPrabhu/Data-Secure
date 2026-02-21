/**
 * Message controller: send (encrypt with AES, wrap key with receiver RSA), get (return ciphertext only).
 * Server never decrypts message content.
 */
const { supabase } = require('../config/supabase');
const cryptoService = require('../services/cryptoService');

/**
 * POST /api/messages/send
 * Body: { receiver_id, message } (message is plaintext; client could pre-encrypt for extra paranoia but we encrypt here for clarity).
 * Sender encrypts with random AES key, encrypts AES key with receiver's public key, stores both.
 */
async function sendMessage(req, res) {
  try {
    const senderId = req.user.id;
    const { receiver_id, message } = req.body;

    const { data: receiver, error: receiverError } = await supabase
      .from('users')
      .select('id, public_key')
      .eq('id', receiver_id)
      .single();

    if (receiverError || !receiver) {
      return res.status(404).json({ error: 'Receiver not found' });
    }
    if (!receiver.public_key) {
      return res.status(400).json({ error: 'Receiver has no public key' });
    }

    const { aesKey, iv } = cryptoService.generateAesKeyAndIv();
    const { ciphertext, iv: storedIv } = cryptoService.encryptWithAes(message, aesKey, iv);
    const encrypted_aes_key = cryptoService.encryptAesKeyWithRsaPublic(
      aesKey,
      receiver.public_key
    );

    const { data: msg, error } = await supabase
      .from('messages')
      .insert({
        sender_id: senderId,
        receiver_id: receiver_id,
        encrypted_message: ciphertext,
        encrypted_aes_key,
        iv: storedIv
      })
      .select('id, sender_id, receiver_id, created_at')
      .single();

    if (error) {
      return res.status(500).json({ error: 'Failed to send message', details: error.message });
    }

    return res.status(201).json({
      message: 'Message sent',
      data: { id: msg.id, sender_id: msg.sender_id, receiver_id: msg.receiver_id, created_at: msg.created_at }
    });
  } catch (err) {
    console.error('Send message error:', err);
    return res.status(500).json({ error: 'Failed to send message' });
  }
}

/**
 * GET /api/messages
 * Returns messages where current user is sender or receiver. Only encrypted payloads;
 * decryption happens on client using private key.
 */
async function getMessages(req, res) {
  try {
    const userId = req.user.id;

    const { data: messages, error } = await supabase
      .from('messages')
      .select('id, sender_id, receiver_id, encrypted_message, encrypted_aes_key, iv, created_at')
      .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
      .order('created_at', { ascending: false });

    if (error) {
      return res.status(500).json({ error: 'Failed to fetch messages', details: error.message });
    }

    const { data: users } = await supabase.from('users').select('id, username, email');
    const userMap = (users || []).reduce((acc, u) => ({ ...acc, [u.id]: u }), {});

    const list = (messages || []).map((m) => ({
      id: m.id,
      sender_id: m.sender_id,
      receiver_id: m.receiver_id,
      sender_username: userMap[m.sender_id]?.username,
      receiver_username: userMap[m.receiver_id]?.username,
      encrypted_message: m.encrypted_message,
      encrypted_aes_key: m.encrypted_aes_key,
      iv: m.iv,
      created_at: m.created_at,
      is_inbound: m.receiver_id === userId
    }));

    return res.json({ messages: list });
  } catch (err) {
    console.error('Get messages error:', err);
    return res.status(500).json({ error: 'Failed to fetch messages' });
  }
}

module.exports = { sendMessage, getMessages };
