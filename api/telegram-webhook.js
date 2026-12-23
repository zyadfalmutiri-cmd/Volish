// api/telegram-webhook.js
const { callGeminiWithRetry, parseGeminiJson } = require('../lib/geminiCall');
const { riyadhDay, questionFor, countStreak } = require('../lib/daily');

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const MAX_TURNS = 9;
const VOICE_BUCKET = 'telegram-voices';
const WEBSITE_URL = 'https://volish.vercel.app';
const BOT_URL = 'https://t.me/Volishbot';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash';

const OPENING_QUESTION = {
  en: "Hi! Let's start — tell me a little about yourself and what you did today.",
  ar: 'هلا! خلنا نبدأ — حدثني شوي عن نفسك وش سويت اليوم.',
  type: 'talk',
  topicCategory: 'intro_daily_life'
};

// المواقف الواقعية: التصنيف يبدأ بـ scenario_ عشان يبقى النموذج داخل الموقف
const SCENARIOS = {
  interview: {
    label: '💼 مقابلة وظيفة',
    en: "Thanks for coming in today. Can you tell me about yourself and why you want this job?",
    ar: 'أنا اللي بقابلك. عرّف بنفسك وقل لي ليش تبي هالوظيفة.'
  },
  airport: {
    label: '✈️ المطار',
    en: "Good morning! May I see your passport? Where are you flying today, and why?",
    ar: 'أنا موظف المطار. وين مسافر اليوم وليش؟'
  },
  restaurant: {
    label: '🍽️ المطعم',
    en: "Hi, welcome! I'll be your server tonight. What can I get you to start?",
    ar: 'أنا النادل. وش تبي تطلب بالبداية؟'
  }
};

const IELTS_BY_CEFR = { A1: '2.0–3.0', A2: '3.5–4.0', B1: '4.5–5.5', B2: '6.0–6.5', C1: '7.0–8.0', C2: '8.5–9.0' };
const LEVEL_AR = { A1: 'مبتدئ', A2: 'مبتدئ متقدم', B1: 'متوسط', B2: 'متوسط متقدم', C1: 'متقدم', C2: 'محترف' };

const PRIVACY_NOTE = '🔒 للعلم: إجاباتك ورسايلك الصوتية تنحفظ عندنا، فلا ترسل معلومات حساسة.';
const HELP_TEXT = `اختبار من ${MAX_TURNS} أسئلة يقيّم إنجليزيتك. جاوب بنص أو رسالة صوتية.\n\n/start اختبار جديد\n/scenario مواقف واقعية\n/daily تحدي اليوم\n/review راجع أخطاءك\n/myresult آخر نتيجة\n/invite رابط دعوتك\n/help المساعدة\n\n${PRIVACY_NOTE}`;
const ERROR_TEXT = '⚠️ صار خلل من عندنا. أرسل رسالتك مرة ثانية بعد شوي.';

// ---------- Rate limiting (per Telegram chat_id) ----------
// يعيد استخدام نفس دالة check_and_increment_rate_limit المستخدمة بـ lib/rateLimit.js
// (مصممة أصلًا لـ IP)، بس نمرر لها مفتاح خاص بكل محادثة تيليجرام بدل الـIP،
// عشان نمنع إغراق البوت برسائل متتالية تستنزف مفتاح Gemini.
const TG_RATE_MAX_REQUESTS = 15;
const TG_RATE_WINDOW_SECONDS = 60;

async function checkTelegramRateLimit(chatId) {
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) return true; // fail-open لو env ناقصة

  try {
    const resp = await fetch(`${SUPABASE_URL}/rest/v1/rpc/check_and_increment_rate_limit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SERVICE_ROLE_KEY}`
      },
      body: JSON.stringify({
        p_client_ip: `tg:${chatId}`,
        p_max_requests: TG_RATE_MAX_REQUESTS,
        p_window_seconds: TG_RATE_WINDOW_SECONDS
      })
    });
    if (!resp.ok) return true; // fail-open لو صار خطأ من جهة Supabase
    const allowed = await resp.json();
    return allowed === true;
  } catch (e) {
    return true; // fail-open لو صار خطأ شبكة
  }
}

// ---------- Supabase REST (service role) ----------
const sbHeaders = (extra) => ({ apikey: SERVICE_ROLE_KEY, Authorization: `Bearer ${SERVICE_ROLE_KEY}`, ...extra });

async function sbGet(chatId) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/telegram_sessions?chat_id=eq.${chatId}&select=*`, {
    headers: sbHeaders()
  });
  const rows = await res.json();
  return rows[0] || null;
}

async function sbUpsert(session) {
  // last_report ينكتب لحاله في sbSaveReport
  const { last_report, ...row } = session;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/telegram_sessions`, {
    method: 'POST',
    headers: sbHeaders({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' }),
    body: JSON.stringify({ ...row, updated_at: new Date().toISOString() })
  });
  if (!res.ok) console.error('sbUpsert failed', res.status);
}

// الإضافات التالية معزولة: لو الـmigration ما تطبق، تفشل بدون ما توقف الاختبار
async function sbSaveReport(chatId, report) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/telegram_sessions?chat_id=eq.${chatId}`, {
    method: 'PATCH',
    headers: sbHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ last_report: report })
  });
  if (!res.ok) console.error('sbSaveReport failed', res.status);
}

async function sbAddReferral(referrerId, referredId) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/telegram_referrals`, {
    method: 'POST',
    headers: sbHeaders({ 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates' }),
    body: JSON.stringify({ referrer_chat_id: referrerId, referred_chat_id: referredId })
  });
  if (!res.ok) console.error('sbAddReferral failed', res.status);
}

async function sbCountReferrals(chatId) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/telegram_referrals?referrer_chat_id=eq.${chatId}&select=referred_chat_id`, {
    headers: sbHeaders()
  });
  if (!res.ok) return null;
  return (await res.json()).length;
}

// ترجع false لو المستخدم جاوب اليوم من قبل
async function sbAddDaily(chatId, day, choice, correct) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/telegram_daily`, {
    method: 'POST',
    headers: sbHeaders({ 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=representation' }),
    body: JSON.stringify({ chat_id: chatId, day, choice, correct })
  });
  if (!res.ok) throw new Error(`sbAddDaily failed ${res.status}`);
  return (await res.json()).length > 0;
}

async function sbDailyDays(chatId) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/telegram_daily?chat_id=eq.${chatId}&select=day&order=day.desc&limit=1000`, {
    headers: sbHeaders()
  });
  if (!res.ok) throw new Error(`sbDailyDays failed ${res.status}`);
  return (await res.json()).map(r => r.day);
}

// أقدم خطأ مر عليه يومين وما انحل بالمراجعة
async function sbNextMistake(chatId) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/telegram_daily?chat_id=eq.${chatId}&correct=is.false&mastered=is.false&day=lte.${riyadhDay(-2)}&select=day&order=day.asc&limit=1`, {
    headers: sbHeaders()
  });
  if (!res.ok) throw new Error(`sbNextMistake failed ${res.status}`);
  return (await res.json())[0]?.day || null;
}

async function sbMarkMastered(chatId, day) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/telegram_daily?chat_id=eq.${chatId}&day=eq.${day}`, {
    method: 'PATCH',
    headers: sbHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ mastered: true })
  });
  if (!res.ok) throw new Error(`sbMarkMastered failed ${res.status}`);
}

async function sbSaveFeedback(chatId, messageId, level, accurate) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/telegram_feedback`, {
    method: 'POST',
    headers: sbHeaders({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' }),
    body: JSON.stringify({ chat_id: chatId, message_id: messageId, level, accurate })
  });
  if (!res.ok) console.error('sbSaveFeedback failed', res.status);
  return res.ok;
}

async function sbUploadVoice(chatId, messageId, buffer) {
  const path = `${chatId}/${messageId}.ogg`;
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${VOICE_BUCKET}/${path}`, {
    method: 'POST',
    headers: sbHeaders({ 'Content-Type': 'audio/ogg' }),
    body: buffer
  });
  return res.ok ? path : null;
}

// ---------- Telegram API ----------
async function tgCall(method, body) {
  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

async function tgSend(chatId, text, replyMarkup) {
  const body = { chat_id: chatId, text };
  if (replyMarkup) body.reply_markup = replyMarkup;
  await tgCall('sendMessage', body);
}

async function tgGetFileUrl(fileId) {
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getFile?file_id=${fileId}`);
  const data = await res.json();
  return `https://api.telegram.org/file/bot${BOT_TOKEN}/${data.result.file_path}`;
}

// ---------- المشاركة ----------
function shareMarkup(chatId, level, askFeedback) {
  const link = `${BOT_URL}?start=ref_${chatId}`;
  const text = level
    ? `طلع مستواي بالإنجليزي ${level} 🎯 تقدر تغلبني؟`
    : 'قيّم مستواك بالإنجليزي بهذا البوت 🎯';
  const rows = [
    [{ text: '🌐 زور الموقع', url: WEBSITE_URL }],
    [{ text: '🔄 تحدَّ صديقك', url: `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}` }]
  ];
  if (askFeedback) {
    rows.unshift([
      { text: 'التقييم دقيق 👍🏻', callback_data: `fb:1:${level}` },
      { text: 'مو دقيق 👎🏻', callback_data: `fb:0:${level}` }
    ]);
  }
  return { inline_keyboard: rows };
}

// ---------- تحدي اليوم ----------
async function sendDaily(chatId) {
  const day = riyadhDay();
  const days = await sbDailyDays(chatId);
  if (days.includes(day)) {
    return tgSend(chatId, `✅ جاوبت تحدي اليوم.\n🔥 أيامك المتتالية: ${countStreak(days)}\nارجع بكرة لسؤال جديد.`);
  }
  const { q, options } = questionFor(day);
  await tgSend(chatId, `🔥 تحدي اليوم\n\n${q}`, {
    inline_keyboard: options.map((o, i) => [{ text: o, callback_data: `dq:${day}:${i}` }])
  });
}

async function sendReview(chatId) {
  const day = await sbNextMistake(chatId);
  if (!day) return tgSend(chatId, 'ما عندك أخطاء جاهزة للمراجعة 👌🏻 أخطاء تحدي اليوم تطلع هنا بعد يومين.');
  const { q, options } = questionFor(day);
  await tgSend(chatId, `🔁 راجع خطأك\n\n${q}`, {
    inline_keyboard: options.map((o, i) => [{ text: o, callback_data: `rv:${day}:${i}` }])
  });
}

async function handleCallback(cb) {
  const chatId = cb.message?.chat?.id;
  // لازم نرد على الضغطة عشان يوقف مؤشر التحميل
  const ack = (text) => tgCall('answerCallbackQuery', { callback_query_id: cb.id, text });
  if (!chatId) return ack();
  if (!(await checkTelegramRateLimit(chatId))) return ack('⏳ خذ نفس وجرب بعد شوي.');

  const [kind, a, b] = (cb.data || '').split(':');

  if (kind === 'fb' && LEVELS.includes(b)) {
    const saved = await sbSaveFeedback(chatId, cb.message.message_id, b, a === '1');
    if (!saved) return ack('ما انحفظ تقييمك، جرب بعد شوي.');
    await tgCall('editMessageReplyMarkup', { chat_id: chatId, message_id: cb.message.message_id, reply_markup: shareMarkup(chatId, b) });
    return ack('شكرًا على رأيك!');
  }

  if (kind === 'sc' && Object.hasOwn(SCENARIOS, a)) {
    await ack();
    return startSession(chatId, cb.from, a);
  }

  if (kind === 'dq') {
    if (a !== riyadhDay()) return ack('هذا تحدي يوم سابق. أرسل /daily');
    const { options, answer, explainAr } = questionFor(a);
    const choice = Number(b);
    if (!options[choice]) return ack();
    const correct = choice === answer;
    if (!(await sbAddDaily(chatId, a, choice, correct))) return ack('جاوبت تحدي اليوم، ارجع بكرة 👋🏻');
    await ack();
    const streak = countStreak(await sbDailyDays(chatId));
    const head = correct ? '✅ إجابة صحيحة!' : `❌ غلط. الصحيح: ${options[answer]}`;
    return tgSend(chatId, `${head}\n${explainAr}\n\n🔥 أيامك المتتالية: ${streak}\nارجع بكرة لسؤال جديد.`);
  }

  if (kind === 'rv' && /^\d{4}-\d{2}-\d{2}$/.test(a)) {
    const { options, answer, explainAr } = questionFor(a);
    const choice = Number(b);
    if (!options[choice]) return ack();
    await ack();
    if (choice !== answer) return tgSend(chatId, `❌ لسا. الصحيح: ${options[answer]}\n${explainAr}\n\nبيرجع لك هالسؤال في /review`);
    await sbMarkMastered(chatId, a);
    return tgSend(chatId, `✅ صح! تعلمتها.\n${explainAr}\n\nكمل بـ /review`);
  }

  return ack();
}

// ---------- تحويل الصوت لنص عبر Gemini ----------
async function transcribeVoice(base64Audio) {
  const geminiRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [
            { text: 'Transcribe this English speech to plain text. Output ONLY the transcript, nothing else.' },
            { inlineData: { mimeType: 'audio/ogg', data: base64Audio } }
          ]
        }]
      })
    }
  );
  if (!geminiRes.ok) throw new Error('Gemini transcribe call failed');
  const data = await geminiRes.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return text.trim();
}

// ---------- نفس منطق turn.js ----------
async function runTurn(session) {
  const isCalibration = session.turn_number <= 2;
  const isLastTurn = session.turn_number >= MAX_TURNS;
  const approxLevel = LEVELS[Math.max(0, Math.min(5, session.current_level_index))];
  const category = session.history[0]?.topicCategory || '';
  const scenarioRule = category.startsWith('scenario_')
    ? `\n- ROLE-PLAY: this is a "${category.slice(9)}" situation. Stay in character as the other person, keep every question inside this situation (ignore the topic variety rule), and set topicCategory to "${category}".`
    : '';

  const transcript = session.history.map((h, i) =>
    `Turn ${i + 1} [${h.type}${h.topicCategory ? '/' + h.topicCategory : ''}]: ${h.question}\nStudent: ${h.answer}`
  ).join('\n\n');

  const calibrationInstructions = isCalibration
    ? `\n- IMPORTANT: this is a CALIBRATION turn. Ask the next question at a moderate, universally-approachable difficulty regardless of approxLevel. Still classify "turnCefrEstimate" as accurately as possible.`
    : `\n- This is a normal adaptive turn (calibration is complete). Adapt difficulty using the rules below as usual.`;

  const systemPrompt = `You are an expert English speaking examiner running a live adaptive spoken interview, calibrating difficulty to the CEFR scale (A1-C2) turn by turn.

Rules:
- The student's current estimated level is ${approxLevel}. Judge ONLY the most recent answer (the last turn in the transcript).
- Classify the most recent answer's own CEFR level (turnCefrEstimate) based on grammar accuracy, vocabulary range, coherence, and how well it answers what was asked. Do NOT judge pronunciation/accent — text transcript only.
- Also output "direction": "harder" | "same" | "easier" relative to the question's difficulty.
- If approxLevel is A1/A2: keep questions short/concrete, add gentle encouragement in quickReply.
- If approxLevel is C1/C2: escalate faster, ask genuine follow-ups rooted in the student's actual last answer.
- Vary topic categories: intro_daily_life, opinion_reasoning, narrative_experience, hypothetical_planning, argumentative_debate (C1+ only).
- Natural spoken English, not textbook-formal.${calibrationInstructions}${scenarioRule}
${isLastTurn ? '- This is the FINAL turn. Set "isFinal": true and "nextQuestion": null.' : '- Set "isFinal": false and provide "nextQuestion".'}

Respond with ONLY valid JSON:
{
  "turnCefrEstimate": "one of A1|A2|B1|B2|C1|C2",
  "direction": "harder|same|easier",
  "quickReplyEn": "short natural reaction, max 12 words",
  "quickReplyAr": "Gulf Arabic equivalent",
  "isFinal": ${isLastTurn},
  "nextQuestion": ${isLastTurn ? 'null' : '{"en": "...", "ar": "...", "type": "talk", "topicCategory": "..."}'}
}`;

  const { ok, data } = await callGeminiWithRetry({
    apiKey: GEMINI_API_KEY,
    model: GEMINI_MODEL,
    systemPrompt,
    userText: 'Interview transcript so far:\n\n' + transcript,
    generationConfig: { maxOutputTokens: 1200, responseMimeType: 'application/json', thinkingConfig: { thinkingLevel: 'low' } }
  });
  if (!ok) throw new Error('Gemini turn call failed');
  return parseGeminiJson(data).parsed;
}

// ---------- نفس منطق analyze.js ----------
async function runAnalyze(session) {
  const validLevels = session.turn_levels.filter(l => LEVELS.includes(l));
  const used = validLevels.slice(-5);
  const indices = used.map(l => LEVELS.indexOf(l)).sort((a, b) => a - b);
  let medianIndex = 2;
  if (indices.length) {
    const mid = Math.floor(indices.length / 2);
    medianIndex = indices.length % 2 !== 0 ? indices[mid] : Math.round((indices[mid - 1] + indices[mid]) / 2);
  }
  const finalLevel = LEVELS[medianIndex];

  const transcript = session.history.map((h, i) =>
    `Turn ${i + 1} [${h.type}]: ${h.question}\nStudent: ${h.answer}`
  ).join('\n\n');

  const systemPrompt = `You are an expert English examiner writing the FINAL report for a spoken interview already scored. The determined CEFR level is ${finalLevel} — do not change it, just build the qualitative report around it.

Judge across exactly 4 categories: grammar, vocabulary, fluency, listening_comprehension. Text transcript only — never comment on pronunciation.

Also pick up to 3 real mistakes from the student's answers. "original" must quote the student's own words exactly; "corrected" is the natural English version. If there are no clear mistakes, return an empty array. Ignore punctuation and capitalization.

Respond with ONLY valid JSON:
{
  "summary_ar": "2-3 sentence overall summary in Arabic",
  "categoryScores": [
    {"name_ar": "القواعد", "score": 0-100, "note_ar": "..."},
    {"name_ar": "المفردات", "score": 0-100, "note_ar": "..."},
    {"name_ar": "الطلاقة والتواصل", "score": 0-100, "note_ar": "..."},
    {"name_ar": "الاستماع والفهم", "score": 0-100, "note_ar": "..."}
  ],
  "strengths_ar": ["up to 3, Arabic"],
  "weaknesses_ar": ["up to 3, Arabic"],
  "corrections": [{"original": "...", "corrected": "..."}],
  "recommendation_ar": "1-2 sentence practical recommendation in Arabic"
}`;

  const { ok, data } = await callGeminiWithRetry({
    apiKey: GEMINI_API_KEY,
    model: GEMINI_MODEL,
    systemPrompt,
    userText: 'Full interview transcript:\n\n' + transcript,
    generationConfig: { maxOutputTokens: 2500, responseMimeType: 'application/json', thinkingConfig: { thinkingLevel: 'low' } }
  });
  if (!ok) throw new Error('Gemini analyze call failed');
  const parsed = parseGeminiJson(data).parsed;
  parsed.level = finalLevel;
  parsed.levelName_ar = LEVEL_AR[finalLevel];
  parsed.ieltsEstimate = IELTS_BY_CEFR[finalLevel];
  return parsed;
}

function formatReport(r) {
  const cats = r.categoryScores.map(c => `• ${c.name_ar}: ${c.score}/100 — ${c.note_ar}`).join('\n');
  const fixes = (r.corrections || []).slice(0, 3).map(c => `❌ ${c.original}\n✅ ${c.corrected}`).join('\n\n');
  const fixesBlock = fixes ? `\n\n✏️ من إجاباتك:\n${fixes}` : '';
  return `🎯 النتيجة: ${r.level} (${r.levelName_ar})\n📊 تقدير IELTS: ${r.ieltsEstimate}\n\n${r.summary_ar}\n\n${cats}\n\n✅ نقاط القوة:\n${r.strengths_ar.map(s => '• ' + s).join('\n')}\n\n📌 تحتاج تحسين:\n${r.weaknesses_ar.map(s => '• ' + s).join('\n')}${fixesBlock}\n\n💡 التوصية: ${r.recommendation_ar}\n\n🔥 جرب تحدي اليوم /daily\nابدأ جلسة جديدة بأي وقت بـ /start`;
}

function freshSession(chatId, from, opening) {
  return {
    chat_id: chatId, history: [], pending_question: opening,
    current_level_index: 2, turn_number: 0, turn_levels: [],
    last_direction: null, direction_streak: 0, status: 'in_progress',
    username: from?.username || null, first_name: from?.first_name || null, last_name: from?.last_name || null
  };
}

async function startSession(chatId, from, scenarioKey) {
  const s = SCENARIOS[scenarioKey];
  const opening = s ? { en: s.en, ar: s.ar, type: 'talk', topicCategory: `scenario_${scenarioKey}` } : OPENING_QUESTION;
  await sbUpsert(freshSession(chatId, from, opening));
  await tgSend(chatId, `السؤال 1 من ${MAX_TURNS}\n${opening.ar}\n\n${opening.en}\n\n${PRIVACY_NOTE}`);
}

async function handleCommand(command, payload, chatId, from) {
  if (command === 'start') {
    const ref = /^ref_(\d+)$/.exec(payload || '');
    // الدعوة تنحسب للمستخدم الجديد فقط
    if (ref && Number(ref[1]) !== chatId && !(await sbGet(chatId))) {
      await sbAddReferral(Number(ref[1]), chatId);
    }
    await startSession(chatId, from);
  } else if (command === 'scenario') {
    await tgSend(chatId, 'اختر الموقف (يبدأ جلسة جديدة):', {
      inline_keyboard: Object.entries(SCENARIOS).map(([key, s]) => [{ text: s.label, callback_data: `sc:${key}` }])
    });
  } else if (command === 'daily') {
    await sendDaily(chatId);
  } else if (command === 'review') {
    await sendReview(chatId);
  } else if (command === 'myresult') {
    const report = (await sbGet(chatId))?.last_report;
    if (report) await tgSend(chatId, formatReport(report), shareMarkup(chatId, report.level));
    else await tgSend(chatId, 'ما عندك نتيجة محفوظة. ابدأ بـ /start');
  } else if (command === 'invite') {
    const count = await sbCountReferrals(chatId);
    const countLine = count === null ? '' : `\nدخل من رابطك: ${count}`;
    await tgSend(chatId, `رابط دعوتك:\n${BOT_URL}?start=ref_${chatId}${countLine}`, shareMarkup(chatId));
  } else {
    await tgSend(chatId, HELP_TEXT);
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(200).send('ok');

  if (WEBHOOK_SECRET && req.headers['x-telegram-bot-api-secret-token'] !== WEBHOOK_SECRET) {
    return res.status(401).end();
  }

  let chatId;
  try {
    if (await require('../lib/accountLink').handleTelegramLink(req.body)) return res.status(200).end();

    if (req.body?.callback_query) {
      chatId = req.body.callback_query.message?.chat?.id;
      await handleCallback(req.body.callback_query);
      return res.status(200).end();
    }

    const message = req.body?.message;
    if (!message) return res.status(200).end();
    chatId = message.chat.id;

    const allowed = await checkTelegramRateLimit(chatId);
    if (!allowed) {
      await tgSend(chatId, '⏳ رسايل كثيرة بوقت قصير، خذ نفس وجرب بعد شوي.');
      return res.status(200).end();
    }

    // الأوامر ما تنحسب إجابات
    const cmd = /^\/(\w+)(?:@\w+)?(?:\s+(\S+))?/.exec(message.text || '');
    if (cmd) {
      await handleCommand(cmd[1].toLowerCase(), cmd[2], chatId, message.from);
      return res.status(200).end();
    }

    const session = await sbGet(chatId);
    if (!session || session.status !== 'in_progress') {
      await startSession(chatId, message.from);
      return res.status(200).end();
    }

    let answerText;
    let audioPath = null;
    if (message.voice) {
      await tgSend(chatId, '🎙️ ثانية أسمع...');
      const fileUrl = await tgGetFileUrl(message.voice.file_id);
      const audioRes = await fetch(fileUrl);
      const buf = Buffer.from(await audioRes.arrayBuffer());
      audioPath = await sbUploadVoice(chatId, message.message_id, buf);
      answerText = await transcribeVoice(buf.toString('base64'));
      if (!answerText) {
        await tgSend(chatId, 'ما قدرت أسمع الرسالة، سجلها مرة ثانية 🎙️');
        return res.status(200).end();
      }
    } else if (message.text) {
      answerText = message.text;
    } else {
      await tgSend(chatId, 'ابعث نص أو رسالة صوتية بس 🙂');
      return res.status(200).end();
    }

    const q = session.pending_question;
    session.history.push({ type: q.type, topicCategory: q.topicCategory, question: q.en, answer: answerText, audioPath });
    session.turn_number += 1;

    const result = await runTurn(session);
    session.turn_levels.push(result.turnCefrEstimate);

    if (session.turn_number > 2) {
      if (result.direction === session.last_direction && result.direction !== 'same') {
        session.direction_streak += 1;
        if (session.direction_streak >= 2) {
          session.current_level_index += result.direction === 'harder' ? 1 : -1;
          session.current_level_index = Math.max(0, Math.min(5, session.current_level_index));
          session.direction_streak = 0;
        }
      } else {
        session.direction_streak = 0;
      }
    }
    session.last_direction = result.direction;

    // العدد هو اللي يحدد النهاية، مو رد النموذج
    if (session.turn_number >= MAX_TURNS) {
      const report = await runAnalyze(session);
      const previous = session.last_report?.level;
      session.status = 'completed';
      session.pending_question = null;
      await sbUpsert(session);
      await sbSaveReport(chatId, report);
      const progress = previous ? `\n\n📈 نتيجتك السابقة: ${previous} ← الحالية: ${report.level}` : '';
      await tgSend(chatId, formatReport(report) + progress, shareMarkup(chatId, report.level, true));
    } else {
      session.pending_question = result.nextQuestion;
      const next = `${result.quickReplyAr}\n\nالسؤال ${session.turn_number + 1} من ${MAX_TURNS}\n${result.nextQuestion.ar}\n${result.nextQuestion.en}`;
      await sbUpsert(session);
      await tgSend(chatId, next);
    }

    return res.status(200).end();
  } catch (err) {
    console.error('telegram-webhook error', err);
    if (chatId) await tgSend(chatId, ERROR_TEXT).catch(() => {});
    return res.status(200).end();
  }
};
