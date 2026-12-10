const { requireUser, getDb } = require('../lib/auth');

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_DATA_CHARS = 200 * 1024;

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST' && req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const uid = await requireUser(req, res);
  if (!uid) return;

  const { logId, data } = req.body || {};
  if (!ID_RE.test(String(logId || ''))) return res.status(400).json({ error: 'Invalid logId' });

  try {
    // Scoped to the signed-in user's own logs, so another user's log can never be touched
    const ref = getDb().collection('users').doc(uid).collection('logs').doc(logId);

    if (req.method === 'DELETE') {
      await ref.delete();
      return res.status(200).json({ success: true, action: 'deleted' });
    }

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return res.status(400).json({ error: 'data required for update' });
    }
    if (JSON.stringify(data).length > MAX_DATA_CHARS) {
      return res.status(413).json({ error: 'Log too large' });
    }
    await ref.update({ data, updatedAt: Date.now() });
    return res.status(200).json({ success: true, action: 'updated' });

  } catch (error) {
    if (error && error.code === 5) return res.status(404).json({ error: 'Log not found' });
    console.error('Manage log error:', error);
    return res.status(500).json({ error: 'Operation failed' });
  }
};
