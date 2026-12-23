// تحدي اليوم للموقع: GET يرجع السؤال بدون الحل، وPOST يصحح
const { riyadhDay, questionFor } = require('../lib/daily');

module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const day = riyadhDay();
  const { q, options, answer, explainAr } = questionFor(day);
  if (req.method === 'GET') return res.status(200).json({ day, q, options });
  if (req.method !== 'POST') return res.status(405).end();
  const { choice, day: asked } = req.body || {};
  if (asked !== day) return res.status(409).json({ error: 'expired' });
  if (!Number.isInteger(choice) || !options[choice]) return res.status(400).end();
  return res.status(200).json({ correct: choice === answer, answer: options[answer], explainAr });
};
