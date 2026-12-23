// GET: هل الحساب مربوط؟ POST: رابط ربط جديد
const { getAuthenticatedUserId } = require('../lib/supabaseAuth');
const { getLinkedChat, createLinkUrl } = require('../lib/accountLink');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).end();
  const userId = await getAuthenticatedUserId(req);
  if (!userId) return res.status(401).end();
  try {
    if (req.method === 'GET') return res.status(200).json({ linked: !!(await getLinkedChat(userId)) });
    return res.status(200).json({ url: await createLinkUrl(userId) });
  } catch (e) {
    console.error('link error', e);
    return res.status(500).end();
  }
};
