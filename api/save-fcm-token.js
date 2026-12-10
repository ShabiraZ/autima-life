const { requireUser, getDb } = require('../lib/auth');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const uid = await requireUser(req, res);
  if (!uid) return;

  const { fcmToken, notificationsEnabled } = req.body || {};

  // childName is owned by /api/profile, so it is deliberately not written here
  const update = { updatedAt: Date.now() };
  if (typeof fcmToken === 'string' && fcmToken.length > 0 && fcmToken.length < 4096) {
    update.fcmToken = fcmToken;
    update.notificationsEnabled = true;
  }
  if (notificationsEnabled === false) {
    update.fcmToken = null;
    update.notificationsEnabled = false;
  }

  try {
    await getDb().collection('users').doc(uid).set(update, { merge: true });
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Save FCM token error:', error);
    return res.status(500).json({ error: 'Failed to save' });
  }
};
