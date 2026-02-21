/**
 * List users (id, username) for choosing message receiver. No sensitive data.
 */
const { supabase } = require('../config/supabase');

async function listUsers(req, res) {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('id, username')
      .order('username');

    if (error) {
      return res.status(500).json({ error: 'Failed to fetch users', details: error.message });
    }
    return res.json({ users: data || [] });
  } catch (err) {
    console.error('List users error:', err);
    return res.status(500).json({ error: 'Failed to fetch users' });
  }
}

module.exports = { listUsers };
