const { requireUser, getDb } = require('../lib/auth');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const uid = await requireUser(req, res);
  if (!uid) return;

  const { type } = req.query || {};
  const limit = Math.min(parseInt((req.query || {}).limit) || 50, 1000);

  try {
    let query = getDb().collection('users').doc(uid).collection('logs');
    if (type) query = query.where('type', '==', type);
    const snapshot = await query.orderBy('createdAt', 'desc').limit(limit).get();

    const logs = [];
    snapshot.forEach(doc => {
      logs.push({ id: doc.id, ...doc.data() });
    });

    return res.status(200).json({ success: true, logs });
  } catch (error) {
    console.error('Get logs error:', error);
    return res.status(500).json({ error: 'Failed to fetch logs' });
  }
};
