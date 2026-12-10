const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');

function init() {
  if (!getApps().length) {
    initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  }
}

function getDb() {
  init();
  return getFirestore();
}

// Verifies the Firebase ID token sent as "Authorization: Bearer <token>".
// Returns the verified uid, or sends a 401 and returns null.
// Endpoints must use THIS uid, never a userId supplied by the browser.
async function requireUser(req, res) {
  const match = ((req.headers && req.headers.authorization) || '').match(/^Bearer (.+)$/);
  if (!match) {
    res.status(401).json({ error: 'Sign in required' });
    return null;
  }
  init();
  try {
    const decoded = await getAuth().verifyIdToken(match[1]);
    return decoded.uid;
  } catch (e) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return null;
  }
}

module.exports = { requireUser, getDb };
