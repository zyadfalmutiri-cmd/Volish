// api/analyze.js
// Vercel serverless function — final holistic report: CEFR level + IELTS estimate
// + 4 grouped category scores, computed from the full adaptive interview.
// Requires GEMINI_API_KEY env var (Google AI Studio, free tier).

const { checkRateLimit } = require('../lib/rateLimit');
const { callGeminiWithRetry, parseGeminiJson } = require('../lib/geminiCall');
const { getAuthenticatedUserId, verifySessionOwnership } = require('../lib/supabaseAuth');

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

// يجيب كل turn_cefr_estimate المسجلة فعليًا بقاعدة البيانات لهذي الجلسة —
// هذي القيم كتبها السيرفر نفسه بـapi/turn.js وقت كل دور، فهي المصدر
// الموثوق الوحيد للتصنيف النهائي. لا نثق بمصفوفة turnLevels اللي يرسلها
// المتصفح بالـbody إطلاقًا لو فيه جلسة متحقق منها.
async function fetchServerRecordedLevels(sessionId) {
  try {
    const resp = await fetch(
      `${SUPABASE_URL}/rest/v1/turns?session_id=eq.${encodeURIComponent(sessionId)}&select=turn_index,turn_cefr_estimate&order=turn_index.asc`,
      { headers: { apikey: SERVICE_ROLE_KEY, Authorization: `Bearer ${SERVICE_ROLE_KEY}` } }
    );
    if (!resp.ok) return null;
    const rows = await resp.json();
    if (!Array.isArray(rows)) return null;
    return rows.map(r => r.turn_cefr_estimate).filter(Boolean);
  } catch (e) {
    console.error('analyze.js: failed to fetch server-recorded levels', e);
    return null;
  }
}

// يسجّل التقرير النهائي + حالة الجلسة المكتملة + لقطة التقدّم، كلها من
// السيرفر مباشرة (Service Role) — بدل ما يسويها الفرونت إند بنفسه بعد
// استلام الرد (كان ممكن يتلاعب بالقيمة المحفوظة فعليًا قبل الإدراج).
// Best-effort: فشل الحفظ هنا ما يطيح الرد على المستخدم، بس التقرير وقتها
// ما ينحفظ بسجله (يقدر يحاول /analyze مرة ثانية).
async function persistReportServerSide({ userId, sessionId, finalLevel, parsed, history }) {
  try {
    const topics = Array.from(new Set((history || []).map(h => h.topicCategory).filter(Boolean)));
    const insertResp = await fetch(`${SUPABASE_URL}/rest/v1/reports`, {
      method: 'POST',
      headers: {
        apikey: SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation'
      },
      body: JSON.stringify({
        user_id: userId,
        session_id: sessionId,
        cefr_level: finalLevel,
        range_level: parsed.rangeLevel || null,
        ielts_estimate: parsed.ieltsEstimate || null,
        category_scores: parsed.categoryScores || null,
        strengths: parsed.strengths_ar || null,
        weaknesses: parsed.weaknesses_ar || null,
        corrections: parsed.corrections || null,
        summary: parsed.summary_ar || null,
        recommendation: parsed.recommendation_ar || null,
        topic_categories: topics
      })
    });
    const rows = await insertResp.json().catch(() => null);
    const reportId = (Array.isArray(rows) && rows[0] && rows[0].id) || null;

    await fetch(`${SUPABASE_URL}/rest/v1/sessions?id=eq.${encodeURIComponent(sessionId)}`, {
      method: 'PATCH',
      headers: {
        apikey: SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ status: 'completed', completed_at: new Date().toISOString() })
    });

    await fetch(`${SUPABASE_URL}/rest/v1/progress_snapshots`, {
      method: 'POST',
      headers: {
        apikey: SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ user_id: userId, session_id: sessionId, cefr_level: finalLevel })
    });

    return reportId;
  } catch (e) {
    console.error('analyze.js: failed to persist report server-side', e);
    return null;
  }
}

// تحقق سطحي من شكل رد الذكاء الاصطناعي بعد نجاح JSON.parse — عشان لو رجّع
// JSON صحيح تقنيًا لكن ناقص حقل متوقّع، نرجّع خطأ عربي واضح للفرونت إند
// بدل ما نرسل كائن ناقص يطيح الواجهة.
function validateAnalyzeShape(parsed) {
  if (!parsed || typeof parsed !== 'object') return 'root is not an object';
  if (typeof parsed.summary_ar !== 'string' || !parsed.summary_ar.trim()) return 'missing summary_ar';
  if (!Array.isArray(parsed.categoryScores) || parsed.categoryScores.length !== 4) return 'categoryScores must be an array of 4 items';
  for (const c of parsed.categoryScores) {
    if (!c || typeof c.name_ar !== 'string' || typeof c.score !== 'number' || typeof c.note_ar !== 'string') {
      return 'malformed categoryScores item';
    }
  }
  if (!Array.isArray(parsed.strengths_ar)) return 'strengths_ar must be an array';
  if (!Array.isArray(parsed.weaknesses_ar)) return 'weaknesses_ar must be an array';
  if (!Array.isArray(parsed.corrections)) return 'corrections must be an array';
  if (typeof parsed.recommendation_ar !== 'string' || !parsed.recommendation_ar.trim()) return 'missing recommendation_ar';
  return null; // صحيح
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  // الرايت ليمتر نفسه fail-open داخليًا (يسمح بالطلب لو صار خطأ شبكة/Supabase
  // بالاستدعاء)، لكن لفّيناه هنا كمان بـ try/catch احتياطي عشان أي استثناء
  // غير متوقع (مثلاً بفحص Origin header نفسه) ما يطيح الفنكشن كاملة بخطأ
  // Vercel خام بدل رسالة الخطأ العربية.
  let rateLimitOk = true;
  try {
    rateLimitOk = await checkRateLimit(req);
  } catch (rlErr) {
    console.error('analyze.js: checkRateLimit threw unexpectedly, failing open', rlErr);
    rateLimitOk = true;
  }
  if (!rateLimitOk) {
    res.status(429).json({ error: 'عدد الطلبات كثير جدًا خلال وقت قصير. حاول مرة ثانية بعد دقيقة.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(500).json({
      error: 'GEMINI_API_KEY is not set on the server. Add it in Vercel > Project Settings > Environment Variables, then redeploy.'
    });
    return;
  }

  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash';

  const IELTS_BY_CEFR = {
    A1: '2.0–3.0', A2: '3.5–4.0', B1: '4.5–5.5',
    B2: '6.0–6.5', C1: '7.0–8.0', C2: '8.5–9.0'
  };
  const LEVEL_AR = { A1: 'مبتدئ', A2: 'مبتدئ متقدم', B1: 'متوسط', B2: 'متوسط متقدم', C1: 'متقدم', C2: 'محترف' };

  try {
    const { history, turnLevels, sessionId } = req.body || {};
    if (!Array.isArray(history) || history.length === 0) {
      res.status(400).json({ error: 'Missing "history" array in request body.' });
      return;
    }
    if (history.length > 40) {
      res.status(400).json({ error: 'حجم المحادثة أكبر من المسموح.' });
      return;
    }
    const rawSize = JSON.stringify(req.body || {}).length;
    if (rawSize > 30000) {
      res.status(413).json({ error: 'حجم البيانات المرسلة كبير جدًا.' });
      return;
    }

    // ---- تحقق هوية المستخدم + ملكية الجلسة (لو موجودة) — نفس منطق
    // api/turn.js بالضبط. لو نجح التحقق، نتجاهل turnLevels القادمة من
    // المتصفح كليًا ونجيب القيم الحقيقية من قاعدة البيانات (سجّلها السيرفر
    // نفسه بـapi/turn.js لكل دور). هذا يقفل ثغرة التلاعب بالنتيجة النهائية
    // اللي كانت موثقة سابقًا بهذا الملف.
    let verifiedUserId = null;
    let verifiedSessionId = null;
    if (sessionId) {
      const userId = await getAuthenticatedUserId(req);
      if (!userId) {
        res.status(401).json({ error: 'جلسة الدخول غير صالحة أو منتهية.' });
        return;
      }
      const owns = await verifySessionOwnership(sessionId, userId);
      if (!owns) {
        res.status(403).json({ error: 'لا تملك صلاحية الوصول لهذه الجلسة.' });
        return;
      }
      verifiedUserId = userId;
      verifiedSessionId = sessionId;
    }

    // ---- Deterministic CEFR calculation: median of the last up-to-5 per-turn
    // levels (never an average), so a single stray answer can't skew the result.
    let levelsSource = turnLevels; // guests (no verified session): كما كان تمامًا
    if (verifiedSessionId) {
      const serverLevels = await fetchServerRecordedLevels(verifiedSessionId);
      // لو فشل الجلب لسبب تقني (مو تلاعب)، نرجع مصفوفة فاضية بدل ما نثق
      // بمصفوفة المتصفح لجلسة كان المفروض تكون موثّقة — أأمن نتيجة "غير
      // مؤكدة" (rangeLevel) من نتيجة قابلة للتزوير.
      levelsSource = serverLevels || [];
    }
    const validLevels = (levelsSource || []).filter(l => LEVELS.includes(l));
    const usedLevels = validLevels.slice(-5);
    const indices = usedLevels.map(l => LEVELS.indexOf(l)).sort((a, b) => a - b);

    let medianIndex = 2;
    if (indices.length > 0) {
      const mid = Math.floor(indices.length / 2);
      medianIndex = indices.length % 2 !== 0
        ? indices[mid]
        : Math.round((indices[mid - 1] + indices[mid]) / 2);
    }
    const spread = indices.length ? (indices[indices.length - 1] - indices[0]) : 0;
    const finalLevel = LEVELS[medianIndex];
    const lowConfidence = usedLevels.length < 5 || spread >= 2;
    const rangeLevel = (lowConfidence && indices.length)
      ? `${LEVELS[indices[0]]}–${LEVELS[indices[indices.length - 1]]}`
      : null;

    const transcript = history.map((h, i) =>
      `Turn ${i + 1} [${h.type}]: ${h.question}\nStudent: ${h.answer}`
    ).join('\n\n');

    const systemPrompt = `You are an expert English examiner writing the FINAL report for a spoken interview that has already been scored. The determined CEFR level is ${finalLevel}${rangeLevel ? ` (uncertain, range ${rangeLevel})` : ''} — do NOT change or re-decide this level, just build the qualitative report around it.

Judge across exactly 4 grouped categories only (never give more granular sub-scores):
- grammar: sentence accuracy, structure variety, connectors
- vocabulary: word range, accuracy in context, appropriateness
- fluency: length/coherence of answers, flow, connecting ideas
- listening_comprehension: how relevant/on-topic each answer actually was to what was asked

You only have a text transcript (from speech-to-text) — never comment on pronunciation or accent, since no real audio was analyzed.

Respond with ONLY valid JSON (no markdown fences, no preamble, no explanation outside the JSON). Exact schema:
{
  "summary_ar": "2-3 sentence overall summary in Arabic of the student's English level",
  "categoryScores": [
    {"name_ar": "القواعد", "score": 0-100, "note_ar": "short Arabic note"},
    {"name_ar": "المفردات", "score": 0-100, "note_ar": "short Arabic note"},
    {"name_ar": "الطلاقة والتواصل", "score": 0-100, "note_ar": "short Arabic note"},
    {"name_ar": "الاستماع والفهم", "score": 0-100, "note_ar": "short Arabic note"}
  ],
  "strengths_ar": ["up to 3 short strengths, in Arabic"],
  "weaknesses_ar": ["up to 3 short areas to improve, in Arabic"],
  "corrections": [{"original": "a short phrase from the student's actual answers with a grammar/vocabulary issue", "corrected": "the corrected version"}],
  "recommendation_ar": "1-2 sentence practical study recommendation in Arabic for reaching the next level"
}
Limit "corrections" to at most 3 items. Keep every string concise.`;

    const { ok, status, data } = await callGeminiWithRetry({
      apiKey,
      model,
      systemPrompt,
      userText: 'Full interview transcript:\n\n' + transcript,
      generationConfig: {
        // NOTE: on thinking-enabled Gemini models, internal "thinking" tokens
        // are drawn from this same budget. A tight limit here can let the
        // model burn the whole budget thinking and leave nothing for the
        // actual JSON output, which truncates the response and breaks
        // JSON.parse below. Keep this generous for a 4-category report.
        maxOutputTokens: 2500,
        responseMimeType: 'application/json',
        // القيمة هنا مجرد "نية" افتراضية — lib/geminiCall.js يستبدلها تلقائيًا
        // بالشكل الصح (thinkingLevel أو thinkingBudget) حسب عائلة كل موديل
        // فعليًا يُجرَّب بسلسلة الـfallback.
        thinkingConfig: { thinkingLevel: 'low' }
      }
    });

    if (!ok) {
      res.status(status).json({ error: (data && data.error && data.error.message) || 'Gemini API error' });
      return;
    }

    let parsed, candidate, textOut;
    try {
      ({ parsed, candidate, textOut } = parseGeminiJson(data));
    } catch (parseErr) {
      // Log enough context to diagnose in Vercel logs without exposing
      // internals to the client (e.g. finishReason === 'MAX_TOKENS' means
      // the response got cut off — raise maxOutputTokens further).
      const c = data.candidates && data.candidates[0];
      console.error('analyze.js: failed to parse Gemini JSON', {
        finishReason: c && c.finishReason,
        error: parseErr.message
      });
      res.status(502).json({ error: 'صار خطأ بمعالجة رد نظام الذكاء الاصطناعي. حاول مرة ثانية.' });
      return;
    }

    const shapeError = validateAnalyzeShape(parsed);
    if (shapeError) {
      console.error('analyze.js: Gemini JSON has unexpected shape', {
        finishReason: candidate && candidate.finishReason,
        shapeError,
        textPreview: textOut.slice(0, 300)
      });
      res.status(502).json({ error: 'صار خطأ بمعالجة رد نظام الذكاء الاصطناعي. حاول مرة ثانية.' });
      return;
    }

    parsed.level = finalLevel;
    parsed.levelName_ar = LEVEL_AR[finalLevel];
    parsed.ieltsEstimate = IELTS_BY_CEFR[finalLevel];
    parsed.rangeLevel = rangeLevel;
    parsed.lowConfidence = lowConfidence;

    if (verifiedSessionId) {
      const reportId = await persistReportServerSide({
        userId: verifiedUserId,
        sessionId: verifiedSessionId,
        finalLevel,
        parsed,
        history
      });
      if (reportId) parsed.reportId = reportId;
    }

    res.status(200).json(parsed);
  } catch (err) {
    res.status(500).json({ error: 'صار خطأ غير متوقع بالسيرفر. حاول مرة ثانية.' });
  }
};
