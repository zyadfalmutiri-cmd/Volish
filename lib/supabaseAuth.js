// lib/supabaseAuth.js
//
// يتحقق من هوية المستخدم المسجل دخول اعتمادًا على Supabase Auth نفسه، مو على
// أي شي يرسله الفرونت إند بالـ body. الفرونت إند يرسل توكن الدخول (access
// token) بهيدر Authorization: Bearer <token>، ونتحقق منه هنا عبر استدعاء
// Supabase Auth API مباشرة — هذا يمنع أي شخص من "الادعاء" إنه مستخدم معين
// بس بإرسال user_id وهمي بالـ body.
//
// يُستخدم بـ api/turn.js و api/analyze.js عشان نربط كل نتيجة لحظية (turn)
// والنتيجة النهائية بجلسة (session) حقيقية يملكها المستخدم فعلاً، بدل ما
// نثق بأي قيمة يرسلها المتصفح مباشرة (راجع ملاحظة "يحتاج تحقق" القديمة
// بتعليقات api/analyze.js).

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

// يرجع user_id الحقيقي لو التوكن صحيح، أو null لو ما فيه توكن أو كان غير
// صالح (منتهي، مزوّر، ...). ما يرمي استثناء أبدًا — فشل التحقق يعني ببساطة
// "تعامل مع هذا الطلب كضيف" (نفس سلوك اليوم بالضبط، بدون أي كسر بالتجربة).
async function getAuthenticatedUserId(req) {
  const authHeader = req.headers['authorization'] || req.headers['Authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || !SUPABASE_URL || !SERVICE_ROLE_KEY) return null;

  try {
    const resp = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: SERVICE_ROLE_KEY,
        Authorization: `Bearer ${token}`
      }
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    return (data && data.id) ? data.id : null;
  } catch (e) {
    return null;
  }
}

// يتأكد إن sessionId فعلاً موجود بجدول sessions وملكه نفس userId المتحقق
// منه فوق. يستخدم Service Role (يتجاوز RLS)، فلازم نتحقق من الملكية هنا
// يدويًا بدل ما نعتمد على RLS (اللي أصلاً ما ينطبق على طلبات Service Role).
async function verifySessionOwnership(sessionId, userId) {
  if (!sessionId || !userId || !SUPABASE_URL || !SERVICE_ROLE_KEY) return false;
  try {
    const resp = await fetch(
      `${SUPABASE_URL}/rest/v1/sessions?id=eq.${encodeURIComponent(sessionId)}&user_id=eq.${encodeURIComponent(userId)}&select=id`,
      { headers: { apikey: SERVICE_ROLE_KEY, Authorization: `Bearer ${SERVICE_ROLE_KEY}` } }
    );
    if (!resp.ok) return false;
    const rows = await resp.json();
    return Array.isArray(rows) && rows.length === 1;
  } catch (e) {
    return false;
  }
}

module.exports = { getAuthenticatedUserId, verifySessionOwnership };
