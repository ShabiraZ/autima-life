const { requireUser, getDb } = require('../lib/auth');

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const list = (v) => (Array.isArray(v) ? v.map(x => str(x, 120)).filter(Boolean).slice(0, 10) : []);

// Only known fields are stored, with length limits
function cleanProfile(p) {
  const childName = str(p.childName, 60);
  if (!childName) return null;

  const therapists = list(p.therapists);
  const schools = list(p.schools);
  // Profiles saved before multi-entry support only have single text fields
  if (!therapists.length && str(p.therapist, 120)) therapists.push(str(p.therapist, 120));
  if (!schools.length && str(p.school, 120)) schools.push(str(p.school, 120));

  return {
    childName,
    dob: typeof p.dob === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.dob) ? p.dob : null,
    diagnosis: str(p.diagnosis, 300) || null,
    therapists,
    schools,
    therapist: therapists.join(', ') || null,
    school: schools.join(', ') || null,
    profileComplete: true,
    updatedAt: Date.now()
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const uid = await requireUser(req, res);
  if (!uid) return;

  try {
    const ref = getDb().collection('users').doc(uid);

    if (req.method === 'GET') {
      const snap = await ref.get();
      const profile = snap.exists ? (snap.data().profile || null) : null;
      return res.status(200).json({ profile });
    }

    const clean = cleanProfile((req.body && req.body.profile) || {});
    if (!clean) return res.status(400).json({ error: "Child's name is required" });

    // childName is also kept at the top level because the daily reminder job reads it there
    await ref.set({ profile: clean, childName: clean.childName }, { mergeFields: ['profile', 'childName'] });
    return res.status(200).json({ success: true, profile: clean });

  } catch (error) {
    console.error('Profile error:', error);
    return res.status(500).json({ error: 'Failed to process profile' });
  }
};
