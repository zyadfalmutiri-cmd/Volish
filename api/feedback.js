// تقييم دقة النتيجة من الموقع
const URL_ = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const { level, accurate } = req.body || {};
  if (!/^[ABC][12]$/.test(level || '') || typeof accurate !== 'boolean') return res.status(400).end();
  const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

  // حد بسيط لكل IP عشان ما أحد يغرق الجدول
  const ip = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  const limit = await fetch(`${URL_}/rest/v1/rpc/check_and_increment_rate_limit`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ p_client_ip: `fb:${ip}`, p_max_requests: 5, p_window_seconds: 60 })
  });
  if (limit.ok && (await limit.json()) !== true) return res.status(429).end();

  const saved = await fetch(`${URL_}/rest/v1/web_feedback`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ level, accurate })
  });
  return res.status(saved.ok ? 204 : 502).end();
};
