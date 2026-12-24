// كويز المقاطع داخل البوت
global.window = {};
require('../js/clips-data.js');
const { CLIPS, FILMS } = global.window;
delete global.window;

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const BASE = 'https://volish.vercel.app/clips';

async function tg(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return res.ok;
}

async function sendClip(chatId) {
  const k = Math.floor(Math.random() * CLIPS.length);
  const c = CLIPS[k];
  const order = [0, 1, 2].sort(() => Math.random() - 0.5);
  const sent = await tg('sendVideo', {
    chat_id: chatId,
    video: `${BASE}/${c[0]}${c[1]}.mp4`,
    caption: `🎬 وش قال؟\n${FILMS[c[0]].name} © Blender Foundation (CC BY 3.0)`,
    reply_markup: { inline_keyboard: order.map(o => [{ text: c[3 + o], callback_data: `cl:${k}:${o}` }]) }
  });
  if (!sent) await tg('sendMessage', { chat_id: chatId, text: '⚠️ اللقطة ما جهزت، جرب بعد شوي.' });
}

// ترجع true لو التحديث يخص المقاطع
async function handleClips(update) {
  const msg = update?.message;
  const cb = update?.callback_query;
  if (/^\/clips(?:@\w+)?(?:\s|$)/i.test(msg?.text || '')) {
    await sendClip(msg.chat.id);
    return true;
  }
  const [kind, a, b] = (cb?.data || '').split(':');
  if (kind !== 'cl') return false;
  await tg('answerCallbackQuery', { callback_query_id: cb.id });
  const chatId = cb.message?.chat?.id;
  if (!chatId) return true;
  if (a === 'next') {
    await sendClip(chatId);
    return true;
  }
  const c = CLIPS[Number(a)];
  if (!c) return true;
  // تغيير الأزرار يمنع الإجابة مرتين
  await tg('editMessageReplyMarkup', {
    chat_id: chatId,
    message_id: cb.message.message_id,
    reply_markup: { inline_keyboard: [[{ text: 'لقطة ثانية ◀️', callback_data: 'cl:next' }]] }
  });
  const head = b === '0' ? '✅ صح!' : '❌ غلط.';
  await tg('sendMessage', { chat_id: chatId, text: `${head}\n${c[3]}\n${c[6]}` });
  return true;
}

module.exports = { handleClips };
