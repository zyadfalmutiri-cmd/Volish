// ربط حساب الموقع (Supabase Auth) بمحادثة تيلقرام
const crypto = require('crypto');
const { riyadhDay, questionFor, countStreak } = require('./daily');

const URL_BASE = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const BOT_URL = 'https://t.me/Volishbot';
const CLIPS_URL = 'https://volish.vercel.app/clips.html';
const CODE_MINUTES = 10;

async function sb(path, { method = 'GET', body, prefer } = {}) {
  const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
  if (prefer) headers.Prefer = prefer;
  const res = await fetch(`${URL_BASE}${path}`, { method, headers, body: body && JSON.stringify(body) });
  if (!res.ok) throw new Error(`supabase ${method} ${path.split('?')[0]} ${res.status}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function getLinkedChat(userId) {
  const rows = await sb(`/rest/v1/account_links?user_id=eq.${userId}&select=chat_id`);
  return rows[0]?.chat_id || null;
}

async function createLinkUrl(userId) {
  const code = crypto.randomBytes(16).toString('base64url');
  await sb(`/rest/v1/link_codes?user_id=eq.${userId}`, { method: 'DELETE' });
  await sb('/rest/v1/link_codes', {
    method: 'POST',
    body: { code, user_id: userId, expires_at: new Date(Date.now() + CODE_MINUTES * 60000).toISOString() }
  });
  return `${BOT_URL}?start=link_${code}`;
}

// حالة تحدي اليوم من نفس جدول البوت
async function dailyState(chatId) {
  const day = riyadhDay();
  const rows = await sb(`/rest/v1/telegram_daily?chat_id=eq.${chatId}&select=day,choice,correct&order=day.desc&limit=1000`);
  const today = rows.find(r => r.day === day);
  let message = null;
  if (today) {
    const { options, answer, explainAr } = questionFor(day);
    message = (today.correct ? '✅ إجابة صحيحة!' : `❌ غلط. الصحيح: ${options[answer]}`) + `\n${explainAr}`;
  }
  return { done: !!today, message, streak: countStreak(rows.map(r => r.day)) };
}

// لو جاوب من قبل (من البوت أو الموقع) تبقى الإجابة الأولى
async function saveDaily(chatId, day, choice, correct) {
  await sb('/rest/v1/telegram_daily', {
    method: 'POST',
    prefer: 'resolution=ignore-duplicates',
    body: { chat_id: chatId, day, choice, correct }
  });
}

async function tg(method, body) {
  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

const notExpired = () => `expires_at=gt.${new Date().toISOString()}`;
const EXPIRED = 'الرابط منتهي. ارجع للموقع واطلب رابط ربط جديد.';

async function maskedEmail(userId) {
  const user = await sb(`/auth/v1/admin/users/${userId}`);
  const [name, domain] = (user.email || '').split('@');
  return domain ? `${name.slice(0, 2)}***@${domain}` : 'حسابك بالموقع';
}

// ترجع true لو التحديث يخص الربط أو أمر /clips
async function handleTelegramLink(update) {
  const msg = update?.message;
  const cb = update?.callback_query;
  if (/^\/clips(?:@\w+)?(?:\s|$)/i.test(msg?.text || '')) {
    await tg('sendMessage', {
      chat_id: msg.chat.id,
      text: '🎬 وش قال؟ اسمع اللقطة واختر الجملة الصحيحة.',
      reply_markup: { inline_keyboard: [[{ text: 'ابدأ المقاطع', url: CLIPS_URL }]] }
    });
    return true;
  }
  const start = /^\/start(?:@\w+)?\s+link_([\w-]{10,60})$/.exec(msg?.text || '');
  const confirm = /^ln:([\w-]{10,60})$/.exec(cb?.data || '');
  if (!start && !confirm) return false;

  const chat = start ? msg.chat : cb.message?.chat;
  if (!chat || chat.type !== 'private') return true;
  const chatId = chat.id;

  try {
    // بدون السر يقدر أي أحد يزوّر طلبات تيلقرام
    if (!process.env.TELEGRAM_WEBHOOK_SECRET) throw new Error('TELEGRAM_WEBHOOK_SECRET missing');

    if (start) {
      const rows = await sb(`/rest/v1/link_codes?code=eq.${start[1]}&${notExpired()}&select=user_id`);
      if (!rows.length) {
        await tg('sendMessage', { chat_id: chatId, text: EXPIRED });
        return true;
      }
      const email = await maskedEmail(rows[0].user_id);
      await tg('sendMessage', {
        chat_id: chatId,
        text: `تبي تربط هذي المحادثة بحساب ${email}؟\nلا تأكد إلا إذا أنت اللي طلبت الرابط.`,
        reply_markup: { inline_keyboard: [[{ text: '🔗 أكد الربط', callback_data: `ln:${start[1]}` }]] }
      });
      return true;
    }

    await tg('answerCallbackQuery', { callback_query_id: cb.id });
    // الحذف مع الإرجاع يضمن إن الرمز يستخدم مرة وحدة
    const used = await sb(`/rest/v1/link_codes?code=eq.${confirm[1]}&${notExpired()}`, { method: 'DELETE', prefer: 'return=representation' });
    if (!used.length) {
      await tg('sendMessage', { chat_id: chatId, text: EXPIRED });
      return true;
    }
    const userId = used[0].user_id;
    await sb(`/rest/v1/account_links?or=(user_id.eq.${userId},chat_id.eq.${chatId})`, { method: 'DELETE' });
    await sb('/rest/v1/account_links', { method: 'POST', body: { user_id: userId, chat_id: chatId } });
    await tg('sendMessage', { chat_id: chatId, text: '✅ تم الربط. عداد تحدي اليوم وأخطاؤه صارت وحدة بين الموقع والبوت.' });
  } catch (e) {
    console.error('account link error', e);
    await tg('sendMessage', { chat_id: chatId, text: '⚠️ ما تم الربط، جرب بعد شوي.' }).catch(() => {});
  }
  return true;
}

module.exports = { getLinkedChat, createLinkUrl, dailyState, saveDaily, handleTelegramLink };
