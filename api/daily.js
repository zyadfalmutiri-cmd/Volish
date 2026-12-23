// تحدي اليوم للموقع: GET يرجع السؤال بدون الحل، وPOST يصحح
// لو الحساب مربوط بتيلقرام، العداد والإجابات من نفس جدول البوت
const { riyadhDay, questionFor } = require('../lib/daily');
const { getAuthenticatedUserId } = require('../lib/supabaseAuth');
const { getLinkedChat, dailyState, saveDaily } = require('../lib/accountLink');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).end();
  const day = riyadhDay();
  const { q, options, answer, explainAr } = questionFor(day);

  let chatId = null;
  const userId = await getAuthenticatedUserId(req);
  if (userId) {
    try {
      chatId = await getLinkedChat(userId);
    } catch (e) {
      console.error('daily link lookup failed', e);
    }
  }

  try {
    if (req.method === 'GET') {
      const linked = chatId ? { linked: true, ...(await dailyState(chatId)) } : { linked: false };
      return res.status(200).json({ day, q, options, ...linked });
    }
    const { choice, day: asked } = req.body || {};
    if (asked !== day) return res.status(409).json({ error: 'expired' });
    if (!Number.isInteger(choice) || !options[choice]) return res.status(400).end();
    if (chatId) {
      await saveDaily(chatId, day, choice, choice === answer);
      return res.status(200).json({ linked: true, ...(await dailyState(chatId)) });
    }
    return res.status(200).json({ correct: choice === answer, answer: options[answer], explainAr });
  } catch (e) {
    console.error('daily error', e);
    return res.status(500).end();
  }
};
