// lib/daily.js — بنك أسئلة تحدي اليوم (ثابت، بدون استهلاك Gemini)

// [السؤال, الخيارات, رقم الصحيح, الشرح]
const QUESTIONS = [
  ['She ___ to work every day.', ['go', 'goes', 'going'], 1, 'مع he / she / it نضيف s للفعل في المضارع البسيط.'],
  ['I have lived here ___ 2020.', ['since', 'for', 'from'], 0, 'since مع نقطة البداية، و for مع المدة.'],
  ['He is good ___ math.', ['in', 'on', 'at'], 2, 'نقول good at.'],
  ['We ___ dinner when you called.', ['have', 'were having', 'are having'], 1, 'حدث كان مستمر وقت حدث ثاني في الماضي.'],
  ['If it rains, we ___ at home.', ['will stay', 'stayed', 'would stay'], 0, 'الشرط الأول: if + مضارع، ثم will.'],
  ['There isn\'t ___ milk left.', ['many', 'a few', 'much'], 2, 'milk اسم غير معدود.'],
  ['I\'m looking forward to ___ you.', ['see', 'seeing', 'saw'], 1, 'بعد look forward to يجي الفعل مع ing.'],
  ['This is ___ book I have ever read.', ['the best', 'better', 'the most good'], 0, 'صيغة التفضيل من good هي the best.'],
  ['You ___ wear a seatbelt. It\'s the law.', ['might', 'could', 'must'], 2, 'must للإلزام.'],
  ['My phone ___ yesterday.', ['stole', 'was stolen', 'has stolen'], 1, 'مبني للمجهول في الماضي: was + التصريف الثالث.'],
  ['She asked me where ___.', ['I lived', 'did I live', 'do I live'], 0, 'في السؤال غير المباشر يجي الفاعل قبل الفعل.'],
  ['I ___ my homework already.', ['finish', 'am finishing', 'have finished'], 2, 'already مع المضارع التام.'],
  ['Can you ___ me a favour?', ['make', 'do', 'give'], 1, 'نقول do someone a favour.'],
  ['The meeting is ___ Monday.', ['on', 'in', 'at'], 0, 'مع الأيام نستخدم on.'],
  ['If I ___ rich, I would travel the world.', ['am', 'will be', 'were'], 2, 'الشرط الثاني: if + ماضي، ثم would.'],
  ['He suggested ___ a taxi.', ['to take', 'taking', 'take'], 1, 'بعد suggest يجي الفعل مع ing.'],
  ['I\'m not used to ___ early.', ['waking up', 'wake up', 'woke up'], 0, 'be used to + فعل مع ing.'],
  ['By the time we arrived, the film ___.', ['started', 'has started', 'had started'], 2, 'الحدث الأسبق في الماضي: had + التصريف الثالث.'],
  ['She speaks English ___.', ['fluent', 'fluently', 'fluency'], 1, 'نوصف الفعل بالحال fluently.'],
  ['I need some ___ about the course.', ['information', 'informations', 'an information'], 0, 'information اسم غير معدود.'],
  ['We\'ve run ___ of coffee.', ['off', 'away', 'out'], 2, 'run out of يعني خلص.'],
  ['The man ___ lives next door is a doctor.', ['which', 'who', 'whose'], 1, 'who للأشخاص.'],
  ['I\'d rather ___ at home tonight.', ['stay', 'to stay', 'staying'], 0, 'بعد would rather يجي المصدر بدون to.'],
  ['Despite ___ tired, he kept working.', ['he was', 'of being', 'being'], 2, 'despite يجي بعدها اسم أو فعل مع ing.'],
  ['Could you tell me how much ___?', ['does it cost', 'it costs', 'costs it'], 1, 'سؤال غير مباشر: الفاعل ثم الفعل.'],
  ['I wish I ___ speak French.', ['could', 'can', 'will'], 0, 'بعد wish نستخدم الماضي للتمني.'],
  ['You\'d better ___ a doctor.', ['to see', 'seeing', 'see'], 2, 'had better + المصدر بدون to.'],
  ['The news ___ very surprising.', ['are', 'is', 'were'], 1, 'news مفرد رغم الـ s.'],
  ['She has been studying ___ three hours.', ['for', 'since', 'during'], 0, 'for مع المدة.'],
  ['Not until later ___ the truth.', ['I learned', 'learned I', 'did I learn'], 2, 'إذا بدأت الجملة بـ Not until ينقلب ترتيب الفاعل والفعل المساعد.']
];

// اليوم بتوقيت الرياض (UTC+3)
function riyadhDay(offsetDays = 0) {
  return new Date(Date.now() + 3 * 3600e3 + offsetDays * 86400e3).toISOString().slice(0, 10);
}

function questionFor(day) {
  const [q, options, answer, explainAr] = QUESTIONS[Math.floor(Date.parse(day) / 86400e3) % QUESTIONS.length];
  return { q, options, answer, explainAr };
}

// عدد الأيام المتتالية المنتهية باليوم
function countStreak(days) {
  const set = new Set(days);
  let n = 0;
  while (set.has(riyadhDay(-n))) n += 1;
  return n;
}

module.exports = { riyadhDay, questionFor, countStreak };
