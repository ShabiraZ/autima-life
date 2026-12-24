
const { requireUser } = require('../lib/auth');

// Only allow your approved Autima website domains.
const ALLOWED_ORIGINS = [
  'https://autima-life.vercel.app',
  'https://autima-life.web.app'
];

module.exports = async function handler(req, res) {
  const origin = req.headers.origin;

  // Reject requests from unapproved browser origins.
  if (origin && !ALLOWED_ORIGINS.includes(origin)) {
    return res.status(403).json({
      error: 'Origin not allowed'
    });
  }

  // Set CORS headers for approved origins.
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }

  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization'
  );
  res.setHeader('Access-Control-Max-Age', '86400');

  // Handle browser preflight requests.
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({
      error: 'Method not allowed'
    });
  }

  // Verify Firebase login.
  const uid = await requireUser(req, res);
  if (!uid) return;

  // Validate incoming messages.
  const { messages } = req.body || {};

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({
      error: 'Valid messages are required'
    });
  }

  // Check that the OpenAI API key exists.
  if (!process.env.OPENAI_API_KEY) {
    console.error('OPENAI_API_KEY is not configured');

    return res.status(500).json({
      error: 'AI service is not configured'
    });
  }

  try {
    const response = await fetch(
      'https://api.openai.com/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: messages,
          max_tokens: 300,
          temperature: 0.7
        })
      }
    );

    const data = await response.json();

    // Handle OpenAI errors without exposing internal details.
    if (!response.ok) {
      console.error('OpenAI API returned an error:', response.status);

      return res.status(502).json({
        error: 'AI service temporarily unavailable'
      });
    }

    // Preserve the existing successful response format.
    return res.status(200).json(data);

  } catch (error) {
    console.error('Chat API error:', error.message);

    return res.status(500).json({
      error: 'Failed to contact AI service'
    });
  }
};
