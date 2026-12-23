
const SUPABASE_URL = 'https://strochdiezvzzqqeyqlk.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN0cm9jaGRpZXp2enpxcWV5cWxrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU4NjgzNTYsImV4cCI6MjEwMTQ0NDM1Nn0.u5lXBfjrNpr8Bn_v0KrPGgDzit0kW-cByZIxxe-zsAY';
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const LEVELS = ['A1','A2','B1','B2','C1','C2'];
const LEVEL_AR = {A1:'مبتدئ',A2:'مبتدئ متقدم',B1:'متوسط',B2:'متوسط متقدم',C1:'متقدم',C2:'محترف'};
const LEVEL_INDEX = {A1:0,A2:1,B1:2,B2:3,C1:4,C2:5};

const INTRO_QUESTION = {
  en:"Let's start simple. Tell me your name, where you're from, and one thing you enjoy doing in your free time.",
  ar:"خلّنا نبدأ بشيء بسيط. قول لي اسمك، من وين انت، وشي وحد تحب تسويه بوقت فراغك.",
  type:'talk', topicCategory:'intro_daily_life'
};

const IMAGE_BANK = [
  {
    img:'https://commons.wikimedia.org/wiki/Special:FilePath/People%20at%20the%20flea%20market%20Waterlooplein%20on%20a%20sunny%20Autumn%20day%3B%20free%20photo%20Amsterdam%20by%20Fons%20Heijnsbroek%2C%2010-2021.jpg?width=800',
    en:"Look at this picture. Describe what you see — the place, the people, and what might be happening.",
    ar:"شوف هذي الصورة. وصف اللي تشوفه — المكان، الأشخاص، وايش ممكن يكون صاير."
  },
  {
    img:'https://commons.wikimedia.org/wiki/Special:FilePath/Family%20Portrait.jpg?width=800',
    en:"Look at this second picture. How is it similar to or different from your own daily life?",
    ar:"شوف هذي الصورة. كيف تشبه أو تختلف عن حياتك اليومية؟"
  }
];


const MAX_TURNS_DEFAULT = 9;
const EXTRA_ROUND_TURNS = 3;
const IMAGE_TURN_POSITIONS = [1, 5];

// Phase 2: first N adaptively-fetched questions are used to CALIBRATE the
// starting level, rather than to escalate/de-escalate via the normal
// two-consecutive-signal rule. Prevents beginner intimidation / advanced boredom.
const CALIBRATION_TURNS = 2;

const ICON_MIC = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>';
const ICON_STOP = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"></rect></svg>';
const ICON_SPEAKER = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>';
const ICON_KEYBOARD = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="6" y1="9" x2="6" y2="9.01"></line><line x1="10" y1="9" x2="10" y2="9.01"></line><line x1="14" y1="9" x2="14" y2="9.01"></line><line x1="18" y1="9" x2="18" y2="9.01"></line><line x1="6" y1="13" x2="18" y2="13"></line></svg>';
const ICON_TARGET = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="6"></circle><circle cx="12" cy="12" r="2"></circle></svg>';
const ICON_BULB = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"></path><path d="M10 22h4"></path><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"></path></svg>';

const SAVED_SESSION_KEY = 'volish_saved_session';
const IS_IOS = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function hasSavedSession(){
  try{ return !!localStorage.getItem(SAVED_SESSION_KEY); }catch(e){ return false; }
}
function saveSession(){
  try{
    const s = state;
    localStorage.setItem(SAVED_SESSION_KEY, JSON.stringify({
      history: s.history, turnLevels: s.turnLevels, turnIndex: s.turnIndex,
      maxTurns: s.maxTurns, currentLevelIndex: s.currentLevelIndex,
      directionHistory: s.directionHistory, currentQuestion: s.currentQuestion,
      imagePointer: s.imagePointer, extraRoundOffered: s.extraRoundOffered,
      calibrationEstimates: s.calibrationEstimates, calibrationDone: s.calibrationDone
    }));
  }catch(e){}
}
function loadSession(){
  try{
    const raw = localStorage.getItem(SAVED_SESSION_KEY);
    if(!raw) return null;
    return JSON.parse(raw);
  }catch(e){ return null; }
}
function clearSession(){
  try{ localStorage.removeItem(SAVED_SESSION_KEY); }catch(e){}
}

let state = {
  screen:'intro',
  user:null,
  /* signup overlay shown on top of the results screen (Phase 2/3 UX: sign up
     AFTER the first experience, as a light overlay over the report — never a
     gate before the test, never a separate blocking page) */
  signupDismissed:false,
  overlayMode:'signup',
  overlayEmail:'',
  overlayPhone:'',
  overlayPassword:'',
  overlayError:'',
  overlayLoading:false,
  turnIndex:0,
  maxTurns: MAX_TURNS_DEFAULT,
  currentLevelIndex: 2,
  directionHistory: [],
  turnLevels: [],
  history: [],
  currentQuestion: INTRO_QUESTION,
  imagePointer: 0,
  quickReply:null,
  recognitionSupported: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
  micDenied:false,
  isRecording:false,
  interim:'',
  finalText:'',
  timerSeconds:0,
  timerHandle:null,
  silenceHandle:null,
  lastSpeechTime:0,
  showSilencePrompt:false,
  recognition:null,
  result:null,
  extraRoundOffered:false,
  pendingAction:null,
  errorMsg:'',
  /* level calibration — first 1-2 adaptive questions */
  calibrationEstimates: [],
  calibrationDone: false,
  /* Phase 6: topic categories from this user's last completed session, used
     to steer the opening question of a new session away from repeating them */
  lastSessionTopics: [],
  /* warmup */
  warmupDone:false,
  warmupText:'',
  warmupInterim:'',
  warmupRecording:false,
  warmupCounter:0,
  warmupCounterHandle:null,
  warmupRecognition:null,
  /* live waveform (Web Audio API) */
  audioCtx:null,
  analyser:null,
  waveformRAF:null,
  waveformBars:new Array(28).fill(4),
  /* DB-backed session tracking (logged-in users only) */
  currentSessionId:null,
  /* history / dashboard / settings / plan screens */
  historyReports:null,
  progressSnapshots:null,
  currentPlan:null,
  planLoading:false,
  planError:'',
  /* ===== Routing additions ===== */
  reportLoading:false,
  reportError:'',
  viewingHistoricalReport:false,
  pendingDeepLink:null
};

/* =========================================================================
   URL ROUTING
   Maps in-app "screens" to real browser URLs via the History API, so that:
   - the back/forward buttons work as expected
   - /report/:id is a real, shareable, reloadable link to a saved report
   - /dashboard /history /settings /plan are real, bookmarkable URLs
   Requires a Vercel rewrite (vercel.json) sending all non-/api paths to
   index.html so a hard refresh on a deep URL still boots the SPA.
   ========================================================================= */
let suppressRouting = false;

function screenToPath(){
  switch(state.screen){
    case 'intro': return '/';
    case 'warmup': return '/warmup';
    case 'question':
    case 'loading-turn':
    case 'loading-final':
      return '/session';
    case 'results':
      return (state.result && state.result.reportId) ? ('/report/' + state.result.reportId) : '/report';
    case 'report-loading':
      return state.pendingDeepLink ? ('/report/' + state.pendingDeepLink) : '/report';
    case 'plan': return '/plan';
    case 'dashboard': return '/dashboard';
    case 'history': return '/history';
    case 'settings': return '/settings';
    default: return null; // 'error' and unknown screens: don't touch the URL
  }
}

function syncUrl(replace){
  if(suppressRouting) return;
  const path = screenToPath();
  if(path === null) return;
  if(location.pathname === path) return;
  const fn = replace ? 'replaceState' : 'pushState';
  history[fn]({ screen: state.screen }, '', path);
}

// Navigate to a screen from a user action (adds a new history entry unless
// the target path is identical to the current one, e.g. moving between the
// question/loading-turn/loading-final states which all live at /session).
function goTo(screen, opts){
  state.screen = screen;
  if(opts && opts.replace) syncUrl(true); else syncUrl(false);
  render();
}

// Handle browser Back/Forward. Best-effort: screens that depend on in-memory
// state which no longer exists (e.g. an in-progress test after a hard
// back-navigation) safely fall back to the home screen instead of breaking.
window.addEventListener('popstate', ()=>{
  suppressRouting = true;
  routeFromPath(location.pathname, true);
  suppressRouting = false;
});

function routeFromPath(path, isPopState){
  if(path === '/' || path === ''){
    state.screen = 'intro';
    render();
    return;
  }
  if(path === '/history'){
    state.screen = state.user ? 'history' : 'intro';
    render();
    return;
  }
  if(path === '/dashboard'){
    state.screen = state.user ? 'dashboard' : 'intro';
    render();
    return;
  }
  if(path === '/settings'){
    state.screen = state.user ? 'settings' : 'intro';
    render();
    return;
  }
  if(path === '/plan'){
    // Only meaningful with an active result in memory (fresh completion or
    // a report already loaded this session) — otherwise send home.
    state.screen = state.result ? 'plan' : 'intro';
    render();
    return;
  }
  if(path.indexOf('/report/') === 0){
    const id = path.slice('/report/'.length);
    if(id) loadReportById(id, isPopState);
    else { state.screen = 'intro'; render(); }
    return;
  }
  if(path === '/report'){
    state.screen = state.result ? 'results' : 'intro';
    render();
    return;
  }
  // '/warmup' and '/session' cold-loads have no reconstructable in-memory
  // test state (questions, mic permissions, timers) — send home rather than
  // showing a broken mid-flow screen.
  state.screen = 'intro';
  render();
}

// Open a saved report by id — used both for deep links (cold load / back
// button) and for clicking a row in the History screen.
async function loadReportById(id, isPopState){
  state.screen = 'report-loading';
  state.pendingDeepLink = id;
  if(!isPopState) syncUrl(false);
  render();
  if(!state.user){
    // Reports are RLS-protected to their owner — without a session there is
    // nothing valid to fetch. Send the guest home rather than spinning forever.
    state.screen = 'intro';
    syncUrl(true);
    render();
    return;
  }
  try{
    const { data, error } = await supabaseClient
      .from('reports')
      .select('*')
      .eq('id', id)
      .single();
    if(error || !data) throw new Error('ما قدرنا نلقى هذا التقرير.');
    state.result = {
      reportId: data.id,
      level: data.cefr_level,
      rangeLevel: data.range_level,
      ieltsEstimate: data.ielts_estimate,
      categoryScores: data.category_scores || [],
      strengths_ar: data.strengths || [],
      weaknesses_ar: data.weaknesses || [],
      corrections: data.corrections || [],
      summary_ar: data.summary || '',
      recommendation_ar: data.recommendation || '',
      lowConfidence: false,
      levelName_ar: LEVEL_AR[data.cefr_level] || ''
    };
    state.viewingHistoricalReport = true;
    state.signupDismissed = true; // never show the signup overlay on a historical view
    state.screen = 'results';
    if(!isPopState) syncUrl(true);
    render();
  }catch(err){
    state.reportError = (err && err.message) ? err.message : 'خطأ غير معروف';
    state.screen = 'error';
    state.errorMsg = state.reportError;
    render();
  }
}

function renderBrand(){
  const logoutHtml = state.user ? `<button id="logoutBtn" class="logout-btn">${state.user.email||'حسابي'} · تسجيل خروج</button>` : '';
  // Only show nav on screens where switching away won't lose test progress
  const safeScreens = ['intro','history','dashboard','settings','plan'];
  const navHtml = (state.user && safeScreens.includes(state.screen)) ? `
    <button class="nav-link" id="navDashboard">لوحتي</button>
    <button class="nav-link" id="navHistory">السجل</button>
    <button class="nav-link" id="navSettings">الإعدادات</button>
  ` : '';
  return `<div class="brand"><span class="brand-mark">Volish</span><span class="brand-tag">English Speaking Assessment</span>${navHtml}${logoutHtml}</div>`;
}

function render(){
  const app = document.getElementById('app');
  let body = '';
  if(state.screen==='intro') body = renderIntro();
  else if(state.screen==='warmup') body = renderWarmup();
  else if(state.screen==='question') body = renderQuestion();
  else if(state.screen==='loading-turn') body = renderLoading('جارٍ تجهيز السؤال التالي حسب إجابتك...');
  else if(state.screen==='loading-final') body = renderLoading('جارٍ تحليل إجاباتك وتحديد مستواك...');
  else if(state.screen==='report-loading') body = renderLoading('جارٍ تحميل التقرير...');
  else if(state.screen==='results') body = renderResults();
  else if(state.screen==='error') body = renderErrorScreen();
  else if(state.screen==='history') body = renderHistory();
  else if(state.screen==='dashboard') body = renderDashboard();
  else if(state.screen==='settings') body = renderSettings();
  else if(state.screen==='plan') body = renderPlan();
  app.innerHTML = renderBrand() + body;
  attachHandlers();
  drawWaveformBars();
}

function renderIntro(){
  const restoreHtml = hasSavedSession() ? `
    <div class="restore-banner">
      <p>عندك جلسة غير مكتملة — تبي تكمّل من وين وقفت؟</p>
      <div class="restore-btns">
        <button class="btn-restore" id="resumeBtn">كمّل الجلسة</button>
        <button class="btn-discard" id="discardBtn">ابدأ من جديد</button>
      </div>
    </div>
  ` : '';
    return `
    ${restoreHtml}
    <div class="hero-vp-wrap">
      <svg viewBox="0 0 400 400" width="180" height="180" xmlns="http://www.w3.org/2000/svg">
        <circle cx="200" cy="200" r="170" fill="#26433A" class="hero-vp-backdrop"/>
        <g class="hero-vp-mic">
          <rect x="172" y="150" width="56" height="90" rx="28" ry="28" fill="#f4efe6"/>
          <rect x="197" y="240" width="6" height="26" rx="3" ry="3" fill="#f4efe6"/>
          <rect x="175" y="266" width="50" height="6" rx="3" ry="3" fill="#f4efe6"/>
        </g>
        <circle cx="200" cy="195" r="42" fill="none" stroke="#AE602C" stroke-width="4" class="hero-vp-ring"/>
        <circle cx="200" cy="195" r="42" fill="none" stroke="#AE602C" stroke-width="4" class="hero-vp-ring hero-vp-ring--delayed"/>
      </svg>
    </div>
    <div class="eyebrow">تقييم صوتي تكيّفي</div>
    <h1>وش مستواك بالإنجليزي؟</h1>
    <p class="sub">محادثة قصيرة تكتشف مستواك الحقيقي حسب معيار CEFR العالمي (A1 إلى C2) — الأسئلة تتغيّر تلقائيًا حسب أدائك، وتسمعها وتشوفها مكتوبة بالإنجليزي والعربي، وتجاوب بصوتك.</p>
    <div class="card">
      <ul class="feature-list">
        <li><span class="dot">١</span>حوالي ٨-٩ أسئلة تتكيّف مع مستواك أثناء المحادثة — تصعب لو جوابك قوي، وتسهل لو تحتاج وقت أكثر.</li>
        <li><span class="dot">٢</span>كل سؤال مكتوب ومترجم بالعربي، وتسمعه بصوت إنجليزي أصلي.</li>
        <li><span class="dot">٣</span>تجاوب بالتحدث مباشرة عبر الميكروفون — ولو تعذّر الميكروفون تقدر تكتب إجابتك بدل التسجيل.</li>
        <li><span class="dot">٤</span>بالنهاية تحصل على مستواك بالضبط مع تقدير IELTS تقريبي، وتفصيل ٤ فئات، ونقاط قوتك وأخطاء تحتاج تصحيح.</li>
      </ul>
      <button class="btn" id="startBtn">ابدأ الاختبار</button>
      <p class="mic-note">${state.recognitionSupported ? 'بيطلب المتصفح صلاحية الميكروفون عند أول تسجيل — وافق حتى تقدر تجاوب صوتيًا. لو رفضت الصلاحية بالغلط، تقدر تكتب إجاباتك بدل ذلك.' : 'تنبيه: هذا المتصفح لا يدعم التعرف الصوتي — بترد على الأسئلة كتابة بدل التسجيل الصوتي.'}</p>
    </div>
  `;
}

function renderWarmup(){
  const micText = (state.warmupText + (state.warmupInterim ? ' ' + state.warmupInterim : '')).trim();
  const done = state.warmupDone;
  const fallbackMode = !state.recognitionSupported || state.micDenied;

  if(fallbackMode){
    return `
      <div class="eyebrow">تجهيز الاختبار</div>
      <div class="card">
        <p class="warmup-title">جاهز تبدأ</p>
        <p class="warmup-sub">${!state.recognitionSupported
          ? 'متصفحك الحالي لا يدعم التعرف الصوتي، فبترد على أسئلة الاختبار كتابة بدل التسجيل — هذا ما يأثر على تقييم مستواك.'
          : 'ما قدرنا نوصل لميكروفونك (يمكن رفضت الصلاحية). لا مشكلة — بترد على أسئلة الاختبار كتابة بدل التسجيل الصوتي.'}</p>
        <button class="btn" id="warmupNextBtn" style="margin-top:10px;">ابدأ الاختبار الآن</button>
        ${state.recognitionSupported ? `<button class="listen-btn" id="retryMicWarmupBtn" style="margin-top:14px;width:100%;justify-content:center;">${ICON_MIC} جرب الميكروفون مرة ثانية</button>` : ''}
      </div>
    `;
  }

  return `
    <div class="eyebrow">تجهيز الميكروفون</div>
    <div class="card">
      <p class="warmup-title">جهّز ميكروفونك قبل ما تبدأ</p>
      <p class="warmup-sub">قبل الاختبار، تأكد إن صوتك يوصل صح — قول أي جملة بالإنجليزي لمدة ٥ ثوانٍ.</p>

      <div class="warmup-step"><span class="ws-num">١</span>اضغط الزر واسمح للمتصفح بالوصول للميكروفون</div>
      <div class="warmup-step"><span class="ws-num">٢</span>تكلّم بالإنجليزي لمدة ٥ ثوانٍ — أي جملة تجي ببالك</div>
      <div class="warmup-step"><span class="ws-num">٣</span>اضغط إيقاف، وبعدين ابدأ الاختبار</div>

      ${done ? `
        <div class="warmup-ok">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
          ميكروفونك يشتغل — كلامك وصل بوضوح
        </div>
      ` : ''}

      ${state.warmupRecording ? `
        <div class="rec-zone">
          <button class="mic-btn recording" id="warmupMicBtn">
            <span class="ring"></span><span class="ring"></span><span class="ring"></span>
            <span style="position:relative;z-index:2;display:flex;">${ICON_STOP}</span>
          </button>
          <div class="mic-label">اضغط للإيقاف</div>
          <div class="warmup-counter">${state.warmupCounter > 0 ? formatTime(state.warmupCounter) : ''}</div>
          <div class="waveform" id="waveformWarmup"></div>
        </div>
      ` : `
        <div class="rec-zone">
          <button class="mic-btn" id="warmupMicBtn">
            <span class="ring"></span><span class="ring"></span><span class="ring"></span>
            <span style="position:relative;z-index:2;display:flex;">${ICON_MIC}</span>
          </button>
          <div class="mic-label">${done ? 'سجّل مرة ثانية' : 'اضغط وتكلّم بالإنجليزي'}</div>
          <div class="warmup-counter"></div>
        </div>
      `}

      ${micText ? `<div class="warmup-live">${micText}</div>` : (state.warmupRecording ? `<div class="warmup-live empty">سيظهر كلامك هنا...</div>` : '')}

      <button class="btn" id="warmupNextBtn" style="margin-top:22px;" ${done ? '' : 'disabled'}>ابدأ الاختبار الآن</button>
      <p class="mic-note" style="margin-top:12px;">لو ما ظهر كلامك، تأكد إنك سمحت للمتصفح بالميكروفون — أو تقدر تكمل وترد كتابة.</p>
    </div>
  `;
}

function getPhaseLabel(turnIndex, maxTurns, calibrationDone){
  if(!calibrationDone) return { ar:'تحديد المستوى', en:'Calibrating' };
  const pct = turnIndex / maxTurns;
  if(pct < 0.35) return { ar:'بداية', en:'Warmup' };
  if(pct < 0.7)  return { ar:'استكشاف', en:'Exploring' };
  return { ar:'تعمق', en:'Deep Dive' };
}

function renderQuestion(){
  const q = state.currentQuestion;
  const total = state.maxTurns;
  const pct = Math.round((state.turnIndex/total)*100);
  const transcriptText = (state.finalText + (state.interim?(' '+state.interim):'')).trim();
  const canGoNext = transcriptText.length>0 && !state.isRecording;
  const phase = getPhaseLabel(state.turnIndex, total, state.calibrationDone);
  const showTextFallback = !state.recognitionSupported || state.micDenied;

  // Short-answer hint: show if stopped recording/typing, has some text, but very short
  const wordCount = transcriptText.trim().split(/\s+/).filter(Boolean).length;
  const showShortHint = !state.isRecording && wordCount > 0 && wordCount < 4;

  const quickReplyHtml = state.quickReply ? `
    <div class="quick-reply">
      <span class="qr-dot"></span>
      <span class="qr-text"><b>${state.quickReply.en}</b><br>${state.quickReply.ar}</span>
    </div>
  ` : '';

  const calibrationNoteHtml = (!state.calibrationDone && state.turnIndex>=1) ? `
    <div class="calibration-note">${ICON_TARGET} أول سؤالين نحدد فيها مستواك التقريبي، وبعدها الأسئلة تتكيّف بدقة أكثر.</div>
  ` : '';

  return `
    <div class="progress-wrap">
      <span class="phase-badge"><span class="phase-dot"></span>${phase.ar}</span>
      <span>${pct}%</span>
    </div>
    <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
    ${quickReplyHtml}
    <div class="card">
      <span class="qtag">${topicLabelAr(q.topicCategory)}</span>
      ${q.img?`<img class="question-img" src="${q.img}" alt="question visual">`:''}
      <p class="question-en">${q.en}</p>
      <div class="question-ar-wrap">
        <span class="ar-badge">AR</span>
        <p class="question-ar">${q.ar}</p>
      </div>
      <button class="listen-btn" id="listenBtn">${ICON_SPEAKER} استمع للسؤال</button>

      ${calibrationNoteHtml}
      ${state.errorMsg ? `<div class="warn">${state.errorMsg}</div>` : ''}

      ${showTextFallback ? `
        <div class="fallback-note">
          ${ICON_KEYBOARD}
          <span style="font-family:var(--f-body);font-size:12.5px;color:var(--ink-muted);line-height:1.8;">${!state.recognitionSupported ? 'متصفحك لا يدعم التعرف الصوتي — اكتب إجابتك بالأسفل.' : 'ما قدرنا نوصل للميكروفون — اكتب إجابتك بالأسفل بدل التسجيل.'}</span>
        </div>
        <textarea id="textAnswer" class="text-fallback" placeholder="Write your answer in English here...">${state.finalText||''}</textarea>
        ${state.recognitionSupported ? `<button class="listen-btn" id="retryMicBtn" style="margin-top:14px;">${ICON_MIC} جرب الميكروفون مرة ثانية</button>` : ''}
      ` : `
        <div class="rec-zone">
          <button class="mic-btn ${state.isRecording?'recording':''}" id="micBtn">
            <span class="ring"></span><span class="ring"></span><span class="ring"></span>
            <span style="position:relative;z-index:2;display:flex;">${state.isRecording? ICON_STOP : ICON_MIC}</span>
          </button>
          <div class="mic-label">${state.isRecording? 'اضغط للإيقاف' : (transcriptText? 'اضغط لإعادة التسجيل' : 'اضغط وابدأ الكلام بالإنجليزي')}</div>
          <div class="timer">${state.isRecording? formatTime(state.timerSeconds) : ''}</div>
          ${state.isRecording ? `<div class="waveform" id="waveformMain"></div>` : ''}
          <div class="live-transcript ${transcriptText? '' : 'empty'}">${transcriptText || 'سيظهر كلامك مكتوبًا هنا أثناء التسجيل...'}</div>
          ${state.showSilencePrompt && state.isRecording ? `<div class="silence-prompt">خذ وقتك — قول أي شيء يجي ببالك عن الموضوع 😊</div>` : ''}
        </div>
      `}

      ${showShortHint ? `
        <div class="short-hint">
          <span class="sh-icon">${ICON_BULB}</span>
          جاوبت قصير — حاول تضيف جملة أو جملتين للحصول على تقييم أدق
        </div>
      ` : ''}

      <div class="row-btns">
        <button class="btn secondary" id="skipBtn">تخطي</button>
        <button class="btn" id="nextBtn" ${canGoNext? '' : 'disabled'}>${state.turnIndex===total-1?'إنهاء وتحليل النتيجة':'التالي'}</button>
      </div>
    </div>
  `;
}

function topicLabelAr(cat){
  const map = {
    intro_daily_life:'تعارف وحياة يومية',
    describe_image:'وصف صورة',
    opinion_reasoning:'رأي واستدلال',
    narrative_experience:'سرد تجربة',
    hypothetical_planning:'افتراضي وتخطيط',
    argumentative_debate:'نقاش وتحدٍّ'
  };
  return map[cat] || 'محادثة';
}

function renderLoading(msg){
  return `
    <div class="card">
      <div class="loading-wrap">
        <div class="think-dots"><span></span><span></span><span></span></div>
        <p>${msg}</p>
      </div>
    </div>
  `;
}

function renderErrorScreen(){
  return `
    <div class="card">
      <div class="warn">صار خطأ: ${state.errorMsg}</div>
      <button class="btn" id="retryBtn">حاول مرة ثانية</button>
      <button class="btn secondary" id="errorHomeBtn" style="margin-top:12px;">الرجوع للرئيسية</button>
    </div>
  `;
}

/* ===== History screen ===== */
async function ensureHistoryLoaded(){
  if(state.historyReports !== null || !state.user) return;
  try{
    const { data, error } = await supabaseClient
      .from('reports')
      .select('id, cefr_level, range_level, ielts_estimate, summary, created_at')
      .eq('user_id', state.user.id)
      .order('created_at', { ascending:false })
      .limit(30);
    state.historyReports = (!error && data) ? data : [];
  }catch(e){ state.historyReports = []; }
  render();
}

function renderHistory(){
  if(state.historyReports === null){ ensureHistoryLoaded(); }
  const rows = state.historyReports || [];
  const listHtml = rows.length ? rows.map(r=>{
    const d = new Date(r.created_at);
    const dateStr = d.toLocaleDateString('ar-SA', { year:'numeric', month:'short', day:'numeric' });
    return `
      <button class="warmup-step history-row" data-report-id="${r.id}" style="justify-content:space-between;width:100%;border:none;cursor:pointer;text-align:right;">
        <div style="display:flex;align-items:center;gap:11px;">
          <span class="ws-num">${r.cefr_level||'—'}</span>
          <span>${dateStr} · IELTS ${r.ielts_estimate||'—'}</span>
        </div>
        <span style="color:var(--ink-muted);">←</span>
      </button>`;
  }).join('') : `<p class="sub" style="margin:0;">ما عندك جلسات مكتملة بعد.</p>`;

  return `
    <div class="eyebrow">سجل جلساتك</div>
    <h1>محاولاتك السابقة</h1>
    <div class="card">
      ${state.historyReports === null ? renderLoading('جارٍ تحميل السجل...') : listHtml}
    </div>
  `;
}

/* ===== Dashboard screen ===== */
async function ensureProgressLoaded(){
  if(state.progressSnapshots !== null || !state.user) return;
  try{
    const { data, error } = await supabaseClient
      .from('progress_snapshots')
      .select('cefr_level, date')
      .eq('user_id', state.user.id)
      .order('date', { ascending:true })
      .limit(50);
    state.progressSnapshots = (!error && data) ? data : [];
  }catch(e){ state.progressSnapshots = []; }
  render();
}

// Real SVG line chart for the progress dashboard (replaces the old stacked
// bar list). Plots CEFR level (A1..C2, y-axis) against snapshot date
// (x-axis, evenly spaced by order). Pure inline SVG — no chart library —
// styled with the same brand gradient used elsewhere (violet → gold → coral).
function buildProgressChartSvg(snaps){
  const W = 600, H = 220;
  const padL = 30, padR = 12, padT = 16, padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const n = snaps.length;

  const xFor = (i)=> n<=1 ? padL + innerW/2 : padL + (innerW * i/(n-1));
  const yFor = (idx)=> padT + innerH * (5-idx)/5;

  const points = snaps.map((s,i)=>{
    const idx = LEVEL_INDEX[s.cefr_level] ?? 0;
    return { x:xFor(i), y:yFor(idx), level:s.cefr_level, date:new Date(s.date) };
  });

  const linePath = points.map((p,i)=> (i===0?'M':'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ');
  const baseline = (padT+innerH).toFixed(1);
  const areaPath = n>1
    ? `${linePath} L${points[points.length-1].x.toFixed(1)},${baseline} L${points[0].x.toFixed(1)},${baseline} Z`
    : '';

  const gridHtml = LEVELS.map((lv,idx)=>{
    const y = yFor(idx);
    return `<line class="grid-line" x1="${padL}" y1="${y.toFixed(1)}" x2="${W-padR}" y2="${y.toFixed(1)}"></line>
      <text class="grid-label" x="${padL-6}" y="${(y+3).toFixed(1)}" text-anchor="end">${lv}</text>`;
  }).join('');

  // x-axis date labels — first / middle / last only, to avoid crowding on mobile
  const labelIdxs = n<=1 ? [0] : (n===2 ? [0,1] : [0, Math.floor((n-1)/2), n-1]);
  const uniqueIdxs = Array.from(new Set(labelIdxs));
  const xLabelsHtml = uniqueIdxs.map(i=>{
    const p = points[i];
    const d = p.date.toLocaleDateString('ar-SA', { month:'short', day:'numeric' });
    return `<text class="x-label" x="${p.x.toFixed(1)}" y="${H-8}" text-anchor="middle">${d}</text>`;
  }).join('');

  const dotsHtml = points.map(p=>{
    const dateStr = p.date.toLocaleDateString('ar-SA', { year:'numeric', month:'short', day:'numeric' });
    return `<circle class="chart-dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5"><title>${p.level} · ${dateStr}</title></circle>`;
  }).join('');

  return `
    <div class="chart-wrap">
      <svg class="chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="منحنى تقدم المستوى عبر الوقت">
        <defs>
          <linearGradient id="chartLineGradient" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" style="stop-color:var(--violet-deep)"></stop>
            <stop offset="50%" style="stop-color:var(--gold)"></stop>
            <stop offset="100%" style="stop-color:var(--coral)"></stop>
          </linearGradient>
          <linearGradient id="chartAreaGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style="stop-color:var(--gold)"></stop>
            <stop offset="100%" style="stop-color:var(--gold);stop-opacity:0"></stop>
          </linearGradient>
        </defs>
        ${gridHtml}
        ${areaPath ? `<path class="chart-area" d="${areaPath}"></path>` : ''}
        ${n>1 ? `<path class="chart-line" d="${linePath}"></path>` : ''}
        ${dotsHtml}
        ${xLabelsHtml}
      </svg>
    </div>
  `;
}

function renderDashboard(){
  if(state.progressSnapshots === null){ ensureProgressLoaded(); }
  const snaps = state.progressSnapshots || [];
  const chartHtml = snaps.length
    ? buildProgressChartSvg(snaps)
    : `<p class="sub" style="margin:0;">ما عندك بيانات تقدم بعد — كمّل أول جلسة عشان يبدأ يتكوّن المنحنى.</p>`;
  const latestHtml = snaps.length ? `
    <div class="ielts-chip chart-latest">آخر مستوى مسجّل · ${snaps[snaps.length-1].cefr_level}</div>
  ` : '';

  return `
    <div class="eyebrow">لوحة المتابعة</div>
    <h1>تقدمك عبر الوقت</h1>
    <div class="card">
      ${state.progressSnapshots === null ? renderLoading('جارٍ تحميل بيانات التقدم...') : chartHtml}
      ${state.progressSnapshots !== null ? latestHtml : ''}
    </div>
  `;
}

/* ===== Settings screen ===== */
function renderSettings(){
  return `
    <div class="eyebrow">إعدادات الحساب</div>
    <h1>حسابك</h1>
    <div class="card">
      <p class="sub" style="margin-bottom:6px;">البريد الإلكتروني</p>
      <p style="font-family:var(--f-semibold);color:var(--ink);margin:0 0 20px;">${state.user ? state.user.email : '—'}</p>
      <button class="btn secondary" id="settingsLogoutBtn">تسجيل خروج</button>
    </div>
  `;
}

/* ===== Learning plan screen ===== */
async function ensurePlanLoaded(report){
  if(state.currentPlan || state.planLoading) return;
  state.planLoading = true;
  state.planError = '';
  render();
  try{
    const resp = await fetch('/api/plan', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ report })
    });
    const parsed = await resp.json();
    if(!resp.ok) throw new Error(parsed.error || 'Server error while generating the plan.');
    state.currentPlan = parsed;
    // best-effort save — never blocks the screen
    if(state.user){
      try{
        await supabaseClient.from('learning_plans').insert({
          user_id: state.user.id,
          weekly_goals: parsed.weeklyGoals || null,
          suggested_exercises: parsed.suggestedExercises || null
        });
      }catch(e){}
    }
  }catch(err){
    state.planError = (err && err.message) ? err.message : 'خطأ غير معروف';
  }
  state.planLoading = false;
  render();
}

function renderPlan(){
  if(!state.result) return renderErrorScreen();
  if(!state.currentPlan && !state.planLoading && !state.planError) ensurePlanLoaded(state.result);
  if(state.planLoading) return renderLoading('جارٍ إعداد خطتك الأسبوعية...');
  if(state.planError) return `<div class="card"><div class="warn">صار خطأ: ${state.planError}</div><button class="btn" id="retryPlanBtn">حاول مرة ثانية</button></div>`;

  const goals = (state.currentPlan.weeklyGoals||[]).map(g=>`<li>${g}</li>`).join('');
  const exercises = (state.currentPlan.suggestedExercises||[]).map(ex=>`
    <div class="correction-row">
      <div style="font-family:var(--f-semibold);font-size:13px;color:var(--ink);">${ex.title_ar}</div>
      <div style="font-family:var(--f-body);font-size:12.5px;color:var(--ink-muted);line-height:1.8;">${ex.description_ar}</div>
    </div>`).join('');

  return `
    <div class="eyebrow">خطتك الأسبوعية</div>
    <h1>خطة التحسين الشخصية</h1>
    <div class="card">
      <div class="section-title"><span class="bar"></span>أهداف هذا الأسبوع</div>
      <ul class="plain">${goals}</ul>
      <div class="section-title"><span class="bar"></span>تمارين مقترحة</div>
      ${exercises}
      <button class="btn" id="planBackBtn" style="margin-top:22px;">رجوع للتقرير</button>
    </div>
  `;
}

function renderSignupOverlay(){
  const isSignup = state.overlayMode === 'signup';
  return `
    <div class="overlay-backdrop" id="overlayBackdrop">
      <div class="card overlay-card">
        <div class="eyebrow">${isSignup ? 'احفظ نتيجتك' : 'سجل الدخول'}</div>
        <h1 style="font-size:22px;">${isSignup ? 'سجل عشان تحفظ تقدمك' : 'سجل الدخول لحسابك'}</h1>
        <p class="sub" style="margin-bottom:18px;">${isSignup ? 'أنشئ حساب بسيط عشان نحفظ نتيجتك ونتابع تطورك بمحاولات جاية — أو تقدر تتخطى وتشوف نتيجتك الحين.' : 'سجل دخولك لحسابك الحالي.'}</p>
        ${state.overlayError ? `<div class="warn">${state.overlayError}</div>` : ''}
        <div class="auth-fields">
          <input id="overlayEmail" type="email" class="auth-input" placeholder="البريد الإلكتروني" value="${state.overlayEmail||''}">
          ${isSignup ? `<input id="overlayPhone" type="tel" class="auth-input" placeholder="رقم الجوال (اختياري)" value="${state.overlayPhone||''}">` : ''}
          <input id="overlayPassword" type="password" class="auth-input" placeholder="كلمة المرور" value="${state.overlayPassword||''}">
        </div>
        <button class="btn" id="overlaySubmitBtn" style="margin-top:18px;" ${state.overlayLoading?'disabled':''}>${state.overlayLoading ? 'جارٍ التحميل...' : (isSignup ? 'إنشاء الحساب' : 'تسجيل الدخول')}</button>
        <button class="btn secondary" id="overlayToggleBtn" style="margin-top:10px;">${isSignup ? 'لديك حساب؟ سجل الدخول' : 'ليس لديك حساب؟ أنشئه'}</button>
        <button class="btn secondary" id="overlaySkipBtn" style="margin-top:10px;border:none;color:var(--muted-on-dark);">لاحقًا</button>
      </div>
    </div>
  `;
}

function renderResults(){
  const r = state.result;
  const idx = LEVEL_INDEX[r.level] ?? 2;
  const angle = (idx*30+15-90);
  const strengths = (r.strengths_ar||[]).map(s=>`<li>${s}</li>`).join('');
  const weaknesses = (r.weaknesses_ar||[]).map(s=>`<li>${s}</li>`).join('');
  const corrections = (r.corrections||[]).map(c=>`
    <div class="correction-row">
      <div class="orig">${c.original}</div>
      <div class="fixed">✓ ${c.corrected}</div>
    </div>`).join('');
  const categories = (r.categoryScores||[]).map(c=>`
    <div class="cat-row">
      <div class="cat-top"><span>${c.name_ar}</span><span class="cat-score">${c.score}/100</span></div>
      <div class="cat-track"><div class="cat-fill" style="width:${c.score}%"></div></div>
      <div class="cat-note">${c.note_ar||''}</div>
    </div>`).join('');

  const displayedLevel = r.rangeLevel || r.level;
  const showOverlay = !state.user && state.showSignup && !state.signupDismissed;
  const historical = !!state.viewingHistoricalReport;

  return `
    <div class="eyebrow">${historical ? 'تقرير محفوظ' : 'نتيجة التقييم'}</div>
    ${historical ? `<button class="listen-btn" id="backToHistoryBtn" style="margin-bottom:16px;">→ الرجوع للسجل</button>` : ''}
    <div class="card">
      <div class="gauge-wrap">
        <div class="gauge"><div class="needle" id="resultNeedle" data-angle="${angle}"></div></div>
        <div class="gauge-labels"><span>A1</span><span>A2</span><span>B1</span><span>B2</span><span>C1</span><span>C2</span></div>
        <div class="level-big">${displayedLevel}</div>
        <div class="level-name">${r.levelName_ar || LEVEL_AR[r.level] || ''}</div>
        <div class="ielts-chip">تقدير IELTS تقريبي · ${r.ieltsEstimate || '—'}</div>
      </div>

      ${r.lowConfidence ? `<div class="confidence-note">النتيجة تقريبية وتفاوتت إجاباتك بين مستويات متقاربة — ${state.extraRoundOffered ? 'ننصحك بجلسة ثانية لاحقًا لدقة أعلى.' : 'تقدر تسوي جولة إضافية الحين لرفع الدقة.'}</div>` : ''}

      <div class="summary-box">${r.summary_ar || ''}</div>

      <div class="section-title"><span class="bar"></span>التفصيل حسب ٤ فئات</div>
      ${categories}

      <div class="section-title"><span class="bar"></span>نقاط قوتك</div>
      <ul class="plain">${strengths}</ul>

      <div class="section-title"><span class="bar"></span>تحتاج تشتغل عليها</div>
      <ul class="plain">${weaknesses}</ul>

      ${corrections? `<div class="section-title"><span class="bar"></span>أمثلة من إجاباتك مع التصحيح</div>${corrections}`:''}

      <div class="section-title"><span class="bar"></span>توصية</div>
      <div class="summary-box">${r.recommendation_ar || ''}</div>

      <div class="row-btns" style="margin-top:24px;">
        ${(!historical && !state.extraRoundOffered) ? `<button class="btn secondary" id="extraRoundBtn">جولة إضافية لدقة أعلى</button>` : ''}
        <button class="btn" id="restartBtn">${historical ? 'اختبار جديد' : 'إعادة الاختبار'}</button>
      </div>
      <button class="btn" id="shareBtn" style="margin-top:12px;">شارك نتيجتك وتحدَّ خويك</button>
      ${!state.user && !historical ? '<button class="btn secondary" id="saveProgressBtn" style="margin-top:12px;">احفظ تقدمك</button>' : ''}
      <button class="btn secondary" id="planBtn" style="margin-top:12px;">خطة التحسين الشخصية</button>
    </div>
    <p class="footer-note">التقييم يعتمد على تحليل نصّي لمحادثة قصيرة (بدون تحليل نطق صوتي حقيقي) — للحصول على تقييم رسمي معتمد يُفضّل اختبار مثل IELTS أو TOEFL.</p>
    ${showOverlay ? renderSignupOverlay() : ''}
  `;
}

function formatTime(s){
  const m = Math.floor(s/60).toString().padStart(2,'0');
  const sec = (s%60).toString().padStart(2,'0');
  return `${m}:${sec}`;
}

function speak(text){
  if(!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = 0.95;
  window.speechSynthesis.speak(u);
}

/* ===== Live waveform (Web Audio API) — Phase 4 ===== */
function startWaveform(stream){
  try{
    const AC = window.AudioContext || window.webkitAudioContext;
    if(!AC || !stream) return;
    state.audioCtx = new AC();
    const source = state.audioCtx.createMediaStreamSource(stream);
    state.analyser = state.audioCtx.createAnalyser();
    state.analyser.fftSize = 64;
    source.connect(state.analyser);
    const dataArray = new Uint8Array(state.analyser.frequencyBinCount);
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = ()=>{
      if(!state.analyser) return;
      state.analyser.getByteFrequencyData(dataArray);
      const bars = state.waveformBars.length;
      const step = Math.floor(dataArray.length/bars) || 1;
      for(let i=0;i<bars;i++){
        const v = dataArray[i*step] || 0;
        state.waveformBars[i] = reduceMotion ? 8 : Math.max(4, Math.round((v/255)*40));
      }
      drawWaveformBars();
      state.waveformRAF = requestAnimationFrame(tick);
    };
    tick();
  }catch(e){ /* mic-level waveform is a nicety, never blocks the flow */ }
}
function stopWaveform(){
  if(state.waveformRAF){ cancelAnimationFrame(state.waveformRAF); state.waveformRAF=null; }
  if(state.audioCtx){ try{ state.audioCtx.close(); }catch(e){} state.audioCtx=null; }
  state.analyser = null;
  state.waveformBars = new Array(28).fill(4);
}
function drawWaveformBars(){
  ['waveformMain','waveformWarmup'].forEach(id=>{
    const el = document.getElementById(id);
    if(!el) return;
    if(el.childElementCount !== state.waveformBars.length){
      el.innerHTML = state.waveformBars.map(()=>'<span class="bar"></span>').join('');
    }
    const bars = el.children;
    for(let i=0;i<bars.length;i++){ bars[i].style.height = state.waveformBars[i]+'px'; }
  });
}

function resetQuestionState(){
  state.isRecording = false;
  state.interim = '';
  state.finalText = '';
  state.timerSeconds = 0;
  state.errorMsg = '';
  state.showSilencePrompt = false;
  state.lastSpeechTime = 0;
  if(state.timerHandle){ clearInterval(state.timerHandle); state.timerHandle=null; }
  if(state.silenceHandle){ clearInterval(state.silenceHandle); state.silenceHandle=null; }
}

function startRecording(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){ render(); return; }
  try{
    const rec = new SR();
    rec.lang = 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e)=>{
      let finalChunk = '';
      let interimChunk = '';
      for(let i=e.resultIndex;i<e.results.length;i++){
        const t = e.results[i][0].transcript;
        if(e.results[i].isFinal) finalChunk += t + ' ';
        else interimChunk += t;
      }
      if(finalChunk) state.finalText = (state.finalText + ' ' + finalChunk).trim();
      state.interim = interimChunk;
      // reset silence clock whenever speech arrives
      state.lastSpeechTime = Date.now();
      state.showSilencePrompt = false;
      render();
    };
    rec.onerror = (e)=>{
      if(e.error === 'not-allowed' || e.error === 'service-not-allowed'){
        // Phase 2: clear alternative path — fall back to a text answer instead of a dead end
        state.micDenied = true;
        state.errorMsg = 'تم رفض إذن الميكروفون. تقدر تفعّل الصلاحية من إعدادات المتصفح لاحقًا، وبالوقت الحالي تكتب إجابتك بدل التسجيل.';
      } else if(e.error === 'no-speech'){
        // ignore
      } else {
        state.errorMsg = 'صار خطأ بالتسجيل الصوتي (' + e.error + '). جرب مرة ثانية أو اكتب إجابتك.';
      }
      stopRecordingInternal();
      render();
    };
    rec.onend = ()=>{
      if(state.isRecording){
        state.isRecording = false;
        if(state.timerHandle){ clearInterval(state.timerHandle); state.timerHandle=null; }
        if(state.silenceHandle){ clearInterval(state.silenceHandle); state.silenceHandle=null; }
        stopWaveform();
        render();
      }
    };
    state.recognition = rec;
    state.isRecording = true;
    state.timerSeconds = 0;
    state.lastSpeechTime = Date.now();
    state.showSilencePrompt = false;
    state.timerHandle = setInterval(()=>{ state.timerSeconds++; render(); }, 1000);
    // Silence detection: encourage after 8 seconds of no new speech (only if no text yet)
    state.silenceHandle = setInterval(()=>{
      if(state.isRecording && !state.finalText && !state.interim){
        if(Date.now() - state.lastSpeechTime > 8000){
          state.showSilencePrompt = true;
          render();
        }
      }
    }, 1000);
    rec.start();
    render();
    // Web Audio API waveform runs alongside SpeechRecognition, on its own mic stream
    if(!IS_IOS && navigator.mediaDevices && navigator.mediaDevices.getUserMedia){
      navigator.mediaDevices.getUserMedia({audio:true}).then(stream=>{
        state._micStream = stream;
        startWaveform(stream);
      }).catch(()=>{});
    }
  }catch(err){
    state.errorMsg = 'ما قدرنا نبدأ التسجيل. حاول مرة ثانية أو اكتب إجابتك.';
    render();
  }
}

function stopRecordingInternal(){
  state.isRecording = false;
  if(state.timerHandle){ clearInterval(state.timerHandle); state.timerHandle=null; }
  if(state.silenceHandle){ clearInterval(state.silenceHandle); state.silenceHandle=null; }
  state.showSilencePrompt = false;
  if(state.recognition){
    try{ state.recognition.stop(); }catch(e){}
  }
  stopWaveform();
  if(state._micStream){ try{ state._micStream.getTracks().forEach(t=>t.stop()); }catch(e){} state._micStream=null; }
}

function stopRecording(){
  stopRecordingInternal();
  render();
}

function startWarmupRecording(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){ state.warmupDone = true; render(); return; }
  try{
    const rec = new SR();
    rec.lang = 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e)=>{
      let finalChunk='', interimChunk='';
      for(let i=e.resultIndex;i<e.results.length;i++){
        const t=e.results[i][0].transcript;
        if(e.results[i].isFinal) finalChunk += t+' ';
        else interimChunk += t;
      }
      if(finalChunk) state.warmupText = (state.warmupText+' '+finalChunk).trim();
      state.warmupInterim = interimChunk;
      render();
    };
    rec.onerror = (e)=>{
      if(e.error === 'not-allowed' || e.error === 'service-not-allowed'){
        // Phase 2: clear alternative path — skip mic entirely and use text answers
        state.micDenied = true;
        state.warmupDone = true;
      } else if(e.error!=='no-speech'){
        state.warmupDone=true; // allow proceeding on other errors
      }
      stopWarmupRecording();
    };
    rec.onend = ()=>{
      if(state.warmupRecording){ stopWarmupRecording(); }
    };
    state.warmupRecognition = rec;
    state.warmupRecording = true;
    state.warmupCounter = 0;
    state.warmupText = '';
    state.warmupInterim = '';
    // Auto-stop after 5 seconds
    state.warmupCounterHandle = setInterval(()=>{
      state.warmupCounter++;
      if(state.warmupCounter >= 5){
        clearInterval(state.warmupCounterHandle);
        state.warmupCounterHandle = null;
        stopWarmupRecording();
        state.warmupDone = true;
        render();
      } else {
        render();
      }
    }, 1000);
    rec.start();
    render();
    if(!IS_IOS && navigator.mediaDevices && navigator.mediaDevices.getUserMedia){
      navigator.mediaDevices.getUserMedia({audio:true}).then(stream=>{
        state._micStream = stream;
        startWaveform(stream);
      }).catch(()=>{});
    }
  }catch(err){
    state.warmupDone = true;
    render();
  }
}

function stopWarmupRecording(){
  state.warmupRecording = false;
  if(state.warmupCounterHandle){ clearInterval(state.warmupCounterHandle); state.warmupCounterHandle=null; }
  if(state.warmupRecognition){ try{ state.warmupRecognition.stop(); }catch(e){} }
  stopWaveform();
  if(state._micStream){ try{ state._micStream.getTracks().forEach(t=>t.stop()); }catch(e){} state._micStream=null; }
  if(state.warmupText || state.warmupInterim) state.warmupDone = true;
  render();
}

async function initAuth(){
  // Silent background session check — never blocks or gates the UI.
  // Guests go straight into the flow; if a session already exists we just
  // reflect it (logout button, and no signup overlay after the test).
  try{
    const { data:{ session } } = await supabaseClient.auth.getSession();
    state.user = session ? session.user : null;
  }catch(e){
    state.user = null;
  }
  if(state.user) loadLastSessionTopics();
  supabaseClient.auth.onAuthStateChange((event, session)=>{
    state.user = session ? session.user : null;
    if(state.user) loadLastSessionTopics();
    render();
  });
  // Resolve the initial URL now that we know whether the visitor is logged
  // in — this is what makes /dashboard, /history, /settings, and
  // /report/:id work as real, reloadable, shareable links.
  suppressRouting = true;
  routeFromPath(location.pathname, true);
  suppressRouting = false;
}

// Phase 6: fetch the topic categories from this user's most recent saved
// report, so the next session can steer its opening question away from
// repeating the same topic. Soft/best-effort — never blocks the UI.
async function loadLastSessionTopics(){
  if(!state.user) { state.lastSessionTopics = []; return; }
  try{
    const { data, error } = await supabaseClient
      .from('reports')
      .select('topic_categories')
      .eq('user_id', state.user.id)
      .order('created_at', { ascending:false })
      .limit(1);
    if(!error && data && data[0] && Array.isArray(data[0].topic_categories)){
      state.lastSessionTopics = data[0].topic_categories;
    } else {
      state.lastSessionTopics = [];
    }
  }catch(e){
    state.lastSessionTopics = [];
  }
}

// Create a DB-backed session row when the test actually starts (logged-in
// users only — guests keep working exactly as before via localStorage).
// يجيب توكن الدخول الحالي (لو المستخدم مسجل دخول) عشان نرسله لـ/api/turn
// و/api/analyze بهيدر Authorization — السيرفر يتحقق منه هو بنفسه، ما نرسل
// أي هوية "مُدّعاة" بالـbody.
async function getAccessToken(){
  try{
    const { data:{ session } } = await supabaseClient.auth.getSession();
    return session ? session.access_token : null;
  }catch(e){ return null; }
}

async function createSessionRecord(){
  state.currentSessionId = null;
  if(!state.user) return;
  try{
    const { data, error } = await supabaseClient
      .from('sessions')
      .insert({ user_id: state.user.id, status:'in_progress' })
      .select('id')
      .single();
    if(!error && data) state.currentSessionId = data.id;
  }catch(e){ /* non-critical — session just won't be trackable in history */ }
}

// ملاحظة: إدراج كل دور (turn) بقاعدة البيانات صار يسويه السيرفر نفسه الحين
// (api/turn.js) وقت ما يحسب turnCefrEstimate فعليًا — مو الفرونت إند. كان
// فيه دالة هنا تسوي الإدراج من المتصفح مباشرة، وهذا كان يفتح باب التلاعب
// بالنتيجة (أي حد يقدر يرسل أي قيمة بدل القيمة الحقيقية). الفرونت إند الحين
// بس يعرض النتيجة اللي يرجعها السيرفر، ولا يكتب شي لجدول turns مباشرة.

// Mark the session completed + drop a progress snapshot for the dashboard.
async function completeSessionRecord(finalLevel){
  if(!state.user || !state.currentSessionId) return;
  try{
    await supabaseClient.from('sessions')
      .update({ status:'completed', completed_at:new Date().toISOString() })
      .eq('id', state.currentSessionId);
    await supabaseClient.from('progress_snapshots').insert({
      user_id: state.user.id, session_id: state.currentSessionId, cefr_level: finalLevel
    });
  }catch(e){}
}

// Phase 6 / Phase 3 data model: persist the finished report for logged-in
// users (reports table) — both for their own history and so the NEXT
// session can avoid repeating this session's opening topic categories.
// Best-effort: a failed save should never interrupt the results screen.
// On success, records the new report's id in state.result.reportId so the
// results screen's URL can immediately become a real, shareable /report/:id.
async function saveReportToSupabase(result){
  if(!state.user) return;
  try{
    const topics = Array.from(new Set(state.history.map(h=>h.topicCategory).filter(Boolean)));
    const { data, error } = await supabaseClient.from('reports').insert({
      user_id: state.user.id,
      session_id: state.currentSessionId || null,
      cefr_level: result.level || null,
      range_level: result.rangeLevel || null,
      ielts_estimate: result.ieltsEstimate || null,
      category_scores: result.categoryScores || null,
      strengths: result.strengths_ar || null,
      weaknesses: result.weaknesses_ar || null,
      corrections: result.corrections || null,
      summary: result.summary_ar || null,
      recommendation: result.recommendation_ar || null,
      topic_categories: topics
    }).select('id').single();
    if(!error && data && state.screen === 'results'){
      state.result.reportId = data.id;
      syncUrl(true); // upgrade the URL from /report to /report/:id in place
    }
  }catch(e){ /* non-critical — never block or interrupt the results screen */ }
}

async function handleOverlaySignup(){
  if(!state.overlayEmail || !state.overlayPassword){
    state.overlayError = 'الرجاء تعبئة الإيميل وكلمة المرور.';
    render();
    return;
  }
  state.overlayError = '';
  state.overlayLoading = true;
  render();
  const { data, error } = await supabaseClient.auth.signUp({
    email: state.overlayEmail,
    password: state.overlayPassword,
    options: { data: { phone: state.overlayPhone || null } }
  });
  state.overlayLoading = false;
  if(error){
    state.overlayError = error.message;
    render();
    return;
  }
  if(data.session){
    state.user = data.user;
    state.signupDismissed = true; // signed up successfully — overlay is done
  } else {
    state.overlayError = 'تم إنشاء الحساب! تحقق من بريدك الإلكتروني لتأكيد الحساب ثم سجل الدخول.';
    state.overlayMode = 'login';
  }
  render();
}

async function handleOverlayLogin(){
  if(!state.overlayEmail || !state.overlayPassword){
    state.overlayError = 'الرجاء تعبئة الإيميل وكلمة المرور.';
    render();
    return;
  }
  state.overlayError = '';
  state.overlayLoading = true;
  render();
  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email: state.overlayEmail,
    password: state.overlayPassword
  });
  state.overlayLoading = false;
  if(error){
    state.overlayError = error.message;
    render();
    return;
  }
  state.user = data.user;
  state.signupDismissed = true;
  render();
}

async function handleLogout(){
  await supabaseClient.auth.signOut();
  state.user = null;
  render();
}

function attachHandlers(){
  const overlayEmailInput = document.getElementById('overlayEmail');
  if(overlayEmailInput) overlayEmailInput.oninput = (e)=>{ state.overlayEmail = e.target.value; };

  const overlayPhoneInput = document.getElementById('overlayPhone');
  if(overlayPhoneInput) overlayPhoneInput.oninput = (e)=>{ state.overlayPhone = e.target.value; };

  const overlayPasswordInput = document.getElementById('overlayPassword');
  if(overlayPasswordInput) overlayPasswordInput.oninput = (e)=>{ state.overlayPassword = e.target.value; };

  const overlaySubmitBtn = document.getElementById('overlaySubmitBtn');
  if(overlaySubmitBtn) overlaySubmitBtn.onclick = ()=>{
    if(state.overlayMode === 'signup') handleOverlaySignup(); else handleOverlayLogin();
  };

  const overlayToggleBtn = document.getElementById('overlayToggleBtn');
  if(overlayToggleBtn) overlayToggleBtn.onclick = ()=>{
    state.overlayMode = state.overlayMode === 'signup' ? 'login' : 'signup';
    state.overlayError = '';
    render();
  };

  const overlaySkipBtn = document.getElementById('overlaySkipBtn');
  if(overlaySkipBtn) overlaySkipBtn.onclick = ()=>{
    state.signupDismissed = true;
    render();
  };

  const logoutBtn = document.getElementById('logoutBtn');
  if(logoutBtn) logoutBtn.onclick = handleLogout;

  const settingsLogoutBtn = document.getElementById('settingsLogoutBtn');
  if(settingsLogoutBtn) settingsLogoutBtn.onclick = handleLogout;

  const navDashboard = document.getElementById('navDashboard');
  if(navDashboard) navDashboard.onclick = ()=> goTo('dashboard');

  const navHistory = document.getElementById('navHistory');
  if(navHistory) navHistory.onclick = ()=> goTo('history');

  const navSettings = document.getElementById('navSettings');
  if(navSettings) navSettings.onclick = ()=> goTo('settings');

  const planBtn = document.getElementById('planBtn');
  if(planBtn) planBtn.onclick = ()=> goTo('plan');

  const planBackBtn = document.getElementById('planBackBtn');
  if(planBackBtn) planBackBtn.onclick = ()=> goTo('results');

  const backToHistoryBtn = document.getElementById('backToHistoryBtn');
  if(backToHistoryBtn) backToHistoryBtn.onclick = ()=> goTo('history');

  const errorHomeBtn = document.getElementById('errorHomeBtn');
  if(errorHomeBtn) errorHomeBtn.onclick = ()=>{ state.errorMsg=''; goTo('intro'); };

  document.querySelectorAll('.history-row').forEach(el=>{
    el.onclick = ()=>{
      const id = el.getAttribute('data-report-id');
      if(id) loadReportById(id, false);
    };
  });

  const retryPlanBtn = document.getElementById('retryPlanBtn');
  if(retryPlanBtn) retryPlanBtn.onclick = ()=>{ state.planError=''; render(); };

  const startBtn = document.getElementById('startBtn');
  if(startBtn) startBtn.onclick = ()=>{
    // Go to warmup screen first (unless mic not supported)
    state.warmupDone = false;
    state.warmupText = '';
    state.warmupInterim = '';
    state.warmupRecording = false;
    goTo('warmup');
  };

  const resumeBtn = document.getElementById('resumeBtn');
  if(resumeBtn) resumeBtn.onclick = ()=>{
    const saved = loadSession();
    if(!saved){ clearSession(); render(); return; }
    state.history = saved.history || [];
    state.turnLevels = saved.turnLevels || [];
    state.turnIndex = saved.turnIndex || 0;
    state.maxTurns = saved.maxTurns || MAX_TURNS_DEFAULT;
    state.currentLevelIndex = saved.currentLevelIndex ?? 2;
    state.directionHistory = saved.directionHistory || [];
    state.currentQuestion = saved.currentQuestion || INTRO_QUESTION;
    state.imagePointer = saved.imagePointer || 0;
    state.extraRoundOffered = saved.extraRoundOffered || false;
    state.calibrationEstimates = saved.calibrationEstimates || [];
    state.calibrationDone = saved.calibrationDone || false;
    clearSession();
    resetQuestionState();
    goTo('question');
    speak(state.currentQuestion.en);
  };

  const discardBtn = document.getElementById('discardBtn');
  if(discardBtn) discardBtn.onclick = ()=>{ clearSession(); render(); };

  const warmupMicBtn = document.getElementById('warmupMicBtn');
  if(warmupMicBtn) warmupMicBtn.onclick = ()=>{
    if(state.warmupRecording){ stopWarmupRecording(); }
    else { startWarmupRecording(); }
  };

  const retryMicWarmupBtn = document.getElementById('retryMicWarmupBtn');
  if(retryMicWarmupBtn) retryMicWarmupBtn.onclick = ()=>{
    state.micDenied = false;
    state.warmupDone = false;
    render();
  };

  const warmupNextBtn = document.getElementById('warmupNextBtn');
  if(warmupNextBtn) warmupNextBtn.onclick = ()=>{
    if(state.warmupRecording) stopWarmupRecording();
    state.turnIndex = 0;
    state.currentQuestion = INTRO_QUESTION;
    resetQuestionState();
    goTo('question');
    speak(INTRO_QUESTION.en);
    createSessionRecord(); // fire-and-forget — logged-in users only
  };

  const listenBtn = document.getElementById('listenBtn');
  if(listenBtn) listenBtn.onclick = ()=> speak(state.currentQuestion.en);

  const micBtn = document.getElementById('micBtn');
  if(micBtn) micBtn.onclick = ()=>{
    if(state.isRecording){ stopRecording(); }
    else {
      state.finalText=''; state.interim=''; state.errorMsg='';
      startRecording();
    }
  };

  const textAnswer = document.getElementById('textAnswer');
  if(textAnswer){
    textAnswer.oninput = (e)=>{
      state.finalText = e.target.value;
      const nextBtn = document.getElementById('nextBtn');
      if(nextBtn) nextBtn.disabled = state.finalText.trim().length===0;
    };
  }

  const retryMicBtn = document.getElementById('retryMicBtn');
  if(retryMicBtn) retryMicBtn.onclick = ()=>{
    state.micDenied = false;
    state.errorMsg = '';
    render();
  };

  const skipBtn = document.getElementById('skipBtn');
  if(skipBtn) skipBtn.onclick = ()=> advance('(no answer given)');

  const nextBtn = document.getElementById('nextBtn');
  if(nextBtn) nextBtn.onclick = ()=>{
    const answer = (state.finalText||'').trim() || '(no answer given)';
    advance(answer);
  };

  const restartBtn = document.getElementById('restartBtn');
  if(restartBtn) restartBtn.onclick = ()=>{
    clearSession();
    state = {
      screen:'intro', turnIndex:0, maxTurns:MAX_TURNS_DEFAULT, currentLevelIndex:2,
      directionHistory:[], turnLevels:[], history:[], currentQuestion:INTRO_QUESTION,
      imagePointer:0, quickReply:null,
      recognitionSupported: state.recognitionSupported,
      micDenied:false,
      isRecording:false, interim:'', finalText:'', timerSeconds:0, timerHandle:null,
      silenceHandle:null, lastSpeechTime:0, showSilencePrompt:false,
      recognition:null, result:null, extraRoundOffered:false, pendingAction:null, errorMsg:'',
      calibrationEstimates:[], calibrationDone:false,
      warmupDone:false, warmupText:'', warmupInterim:'', warmupRecording:false,
      warmupCounter:0, warmupCounterHandle:null, warmupRecognition:null,
      audioCtx:null, analyser:null, waveformRAF:null, waveformBars:new Array(28).fill(4),
      user: state.user,
      signupDismissed:false, overlayMode:'signup', overlayEmail:'', overlayPhone:'', overlayPassword:'', overlayError:'', overlayLoading:false,
      currentSessionId:null, historyReports:null, progressSnapshots:null,
      currentPlan:null, planLoading:false, planError:'',
      reportLoading:false, reportError:'', viewingHistoricalReport:false, pendingDeepLink:null
    };
    syncUrl(false);
    render();
  };

  const extraRoundBtn = document.getElementById('extraRoundBtn');
  if(extraRoundBtn) extraRoundBtn.onclick = ()=>{
    state.extraRoundOffered = true;
    state.maxTurns += EXTRA_ROUND_TURNS;
    state.pendingAction = 'turn';
    goTo('loading-turn');
    fetchNextTurn();
  };

  const retryBtn = document.getElementById('retryBtn');
  if(retryBtn) retryBtn.onclick = ()=>{
    if(state.pendingAction === 'analyze'){
      goTo('loading-final');
      runFinalAnalysis();
    } else {
      goTo('loading-turn');
      fetchNextTurn();
    }
  };

  // Level gauge — animate the needle in exactly once on entry (Phase 4)
  const resultNeedle = document.getElementById('resultNeedle');
  if(resultNeedle){
    const angle = resultNeedle.getAttribute('data-angle');
    requestAnimationFrame(()=>{
      requestAnimationFrame(()=>{ resultNeedle.style.transform = `rotate(${angle}deg)`; });
    });
  }
}

function advance(answer){
  const q = state.currentQuestion;
  state.history.push({
    question:q.en, question_ar:q.ar, type:q.type||'talk', topicCategory:q.topicCategory||'intro_daily_life', answer
  });
  window.speechSynthesis && window.speechSynthesis.cancel();
  stopRecordingInternal();

  if(state.turnIndex >= state.maxTurns - 1){
    state.pendingAction = 'analyze';
    goTo('loading-final');
    runFinalAnalysis();
  } else {
    state.pendingAction = 'turn';
    goTo('loading-turn');
    fetchNextTurn();
  }
}

function applyDirectionSignal(direction){
  if(direction !== 'harder' && direction !== 'easier'){
    state.directionHistory = [];
    return;
  }
  state.directionHistory.push(direction);
  if(state.directionHistory.length >= 2){
    const lastTwo = state.directionHistory.slice(-2);
    if(lastTwo[0] === lastTwo[1]){
      state.currentLevelIndex = Math.max(0, Math.min(5,
        state.currentLevelIndex + (direction === 'harder' ? 1 : -1)
      ));
      state.directionHistory = [];
    }
  }
}

// Phase 2: apply the first CALIBRATION_TURNS estimates directly as the
// starting level (fast, decisive), instead of the slow two-in-a-row rule.
function applyCalibration(turnCefrEstimate){
  state.calibrationEstimates.push(turnCefrEstimate);
  if(state.calibrationEstimates.length >= CALIBRATION_TURNS){
    const idxs = state.calibrationEstimates.map(l => LEVEL_INDEX[l] ?? 2);
    const avg = Math.round(idxs.reduce((a,b)=>a+b,0) / idxs.length);
    state.currentLevelIndex = Math.max(0, Math.min(5, avg));
    state.calibrationDone = true;
    state.directionHistory = [];
  }
}

async function fetchNextTurn(){
  try{
    const turnNumber = state.turnIndex + 1; // the turn we're about to fetch a question for
    const isCalibration = !state.calibrationDone && turnNumber <= CALIBRATION_TURNS;

    // Phase 6: only steer away from the LAST session's topics on the opening
    // turns of THIS session — later turns already vary naturally within-session.
    const avoidTopics = (turnNumber <= CALIBRATION_TURNS) ? state.lastSessionTopics : [];

    const accessToken = state.user ? await getAccessToken() : null;
    const turnHeaders = {'Content-Type':'application/json'};
    if(accessToken) turnHeaders['Authorization'] = `Bearer ${accessToken}`;

    const resp = await fetch('/api/turn', {
      method:'POST',
      headers: turnHeaders,
      body: JSON.stringify({
        history: state.history,
        currentLevelIndex: state.currentLevelIndex,
        turnNumber: turnNumber,
        maxTurns: state.maxTurns,
        isCalibration: isCalibration,
        avoidTopics: avoidTopics,
        sessionId: state.currentSessionId || null
      })
    });
    const parsed = await resp.json();
    if(!resp.ok){
      throw new Error(parsed.error || 'Server error while generating the next question.');
    }

    if(parsed.turnCefrEstimate) state.turnLevels.push(parsed.turnCefrEstimate);

    if(isCalibration){
      if(parsed.turnCefrEstimate) applyCalibration(parsed.turnCefrEstimate);
    } else if(parsed.direction){
      applyDirectionSignal(parsed.direction);
    }

    state.turnIndex++;
    state.quickReply = { en: parsed.quickReplyEn||'', ar: parsed.quickReplyAr||'' };

    if(IMAGE_TURN_POSITIONS.includes(state.turnIndex) && state.imagePointer < IMAGE_BANK.length){
      const img = IMAGE_BANK[state.imagePointer++];
      state.currentQuestion = { en:img.en, ar:img.ar, img:img.img, type:'image', topicCategory:'describe_image' };
    } else if(parsed.nextQuestion){
      state.currentQuestion = {
        en: parsed.nextQuestion.en, ar: parsed.nextQuestion.ar,
        type: parsed.nextQuestion.type || 'talk', topicCategory: parsed.nextQuestion.topicCategory
      };
    }

    resetQuestionState();
    goTo('question');
    speak(state.currentQuestion.en);
  }catch(err){
    saveSession(); // preserve progress on network failure
    state.errorMsg = (err && err.message) ? err.message : 'خطأ غير معروف';
    state.pendingAction = 'turn';
    goTo('error');
  }
}

async function runFinalAnalysis(){
  try{
    const accessToken = state.user ? await getAccessToken() : null;
    const analyzeHeaders = {'Content-Type':'application/json'};
    if(accessToken) analyzeHeaders['Authorization'] = `Bearer ${accessToken}`;

    const resp = await fetch('/api/analyze', {
      method:'POST',
      headers: analyzeHeaders,
      body: JSON.stringify({
        history: state.history,
        turnLevels: state.turnLevels, // يُستخدم بس لو ضيف (بدون جلسة موثّقة) — راجع api/analyze.js
        sessionId: state.currentSessionId || null
      })
    });
    const parsed = await resp.json();
    if(!resp.ok){
      throw new Error(parsed.error || 'Server error while evaluating your answers.');
    }
    clearSession(); // analysis done — no need to keep the saved session
    state.result = parsed;
    state.viewingHistoricalReport = false;
    goTo('results');
    // لو السيرفر رجع reportId، معناه سجّل التقرير وحالة الجلسة بنفسه فعلاً
    // (جلسة موثّقة لمستخدم مسجل دخول) — ما نكرر الإدراج من المتصفح. غير
    // كذا (ضيف، أو تعذّر الحفظ بالسيرفر)، نرجع لنفس سلوك اليوم كـfallback.
    if(parsed.reportId){
      state.result.reportId = parsed.reportId;
      syncUrl(true);
    } else {
      saveReportToSupabase(parsed); // fire-and-forget — never blocks the results screen
      completeSessionRecord(parsed.level);
    }
  }catch(err){
    saveSession(); // preserve progress on network failure
    state.errorMsg = (err && err.message) ? err.message : 'خطأ غير معروف';
    state.pendingAction = 'analyze';
    goTo('error');
  }
}

render();
initAuth();
