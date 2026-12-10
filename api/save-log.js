const { requireUser, getDb } = require('../lib/auth');

const TYPES = ['trigger', 'crisis', 'milestone', 'note'];
const MAX_DATA_CHARS = 200 * 1024;

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const uid = await requireUser(req, res);
  if (!uid) return;

  const { childName, type, data } = req.body || {};
  if (!TYPES.includes(type)) return res.status(400).json({ error: 'Invalid log type' });
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return res.status(400).json({ error: 'data must be an object' });
  }
  if (JSON.stringify(data).length > MAX_DATA_CHARS) {
    return res.status(413).json({ error: 'Log too large' });
  }

  try {
    const logEntry = {
      userId: uid,
      childName: String(childName || 'My Child').slice(0, 60),
      type,
      data,
      timestamp: new Date().toISOString(),
      createdAt: Date.now()
    };

    const docRef = await getDb()
      .collection('users').doc(uid)
      .collection('logs')
      .add(logEntry);

    return res.status(200).json({
      success: true,
      logId: docRef.id,
      message: 'Log saved successfully'
    });
  } catch (error) {
    console.error('Save log error:', error);
    return res.status(500).json({ error: 'Failed to save log' });
  }
};
