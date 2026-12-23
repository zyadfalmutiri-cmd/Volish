(function(){
  var LV = /^[ABC][12]$/;
  function banner(text){
    var d = document.createElement('div');
    d.textContent = text;
    d.style.cssText = 'background:#26433A;color:#F3E9D7;text-align:center;padding:10px 16px;font-size:14px';
    document.body.insertBefore(d, document.body.firstChild);
  }
  var c = new URLSearchParams(location.search).get('c');
  if (c && LV.test(c)) banner('خويك طلع مستواه ' + c + '. تقدر تغلبه؟');
  if (/Snapchat|TikTok|musical_ly|Bytedance|Instagram|Twitter|FBAN|FBAV/i.test(navigator.userAgent))
    banner('المايك ممكن ما يشتغل هنا، افتح الرابط في Safari أو Chrome');

  function card(level){
    var cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350;
    var x = cv.getContext('2d');
    x.fillStyle = '#F3E9D7'; x.fillRect(0,0,1080,1350);
    x.fillStyle = '#26433A'; x.beginPath(); x.arc(540,620,330,0,Math.PI*2); x.fill();
    x.textAlign = 'center'; x.direction = 'rtl';
    function t(s,y,size,color){ x.fillStyle=color; x.font='700 '+size+'px "IBM Plex Sans Arabic",sans-serif'; x.fillText(s,540,y); }
    t('فولش', 150, 80, '#26433A');
    t('مستواي بالإنجليزي', 250, 52, '#2A2318');
    t(level, 690, 220, '#F3E9D7');
    t('وش مستواك؟', 1110, 72, '#AE602C');
    t(location.host, 1230, 40, '#665A45');
    return cv;
  }
  function share(){
    var level = state.result && state.result.level;
    if (!LV.test(level || '')) return;
    var url = location.origin + '/?c=' + level;
    var text = 'طلع مستواي بالإنجليزي ' + level + ' في فولش. تقدر تغلبني؟ ' + url;
    card(level).toBlob(function(blob){
      var file = new File([blob], 'folsh.png', {type:'image/png'});
      if (navigator.canShare && navigator.canShare({files:[file]})) {
        navigator.share({files:[file], text:text}).catch(function(){});
        return;
      }
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'folsh.png'; a.click();
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
    });
    if (window.va) window.va('event', {name:'share'});
  }
  document.addEventListener('click', function(e){
    if (e.target.closest('#shareBtn')) share();
    if (e.target.closest('#saveProgressBtn')) {
      state.showSignup = true; state.signupDismissed = false; render();
    }
  });

  function el(tag, text, css){
    var n = document.createElement(tag);
    if (text) n.textContent = text;
    if (css) n.style.cssText = css;
    return n;
  }
  var BTN = 'display:block;width:100%;margin-top:10px;padding:12px;border-radius:12px;border:1px solid #26433A;background:#fff;color:#26433A;font:inherit;cursor:pointer';

  // ---------- تقييم دقة النتيجة ----------
  var rated = null; // آخر نتيجة انقيّمت
  function addRating(){
    var share = document.getElementById('shareBtn');
    var result = typeof state !== 'undefined' && state.result;
    if (!share || !result || !LV.test(result.level || '') || rated === result || document.getElementById('fbBox')) return;
    var box = el('div', '', 'text-align:center;margin:12px 0');
    box.id = 'fbBox';
    box.appendChild(el('div', 'هل التقييم دقيق؟'));
    [['👍🏻', true], ['👎🏻', false]].forEach(function(o){
      var b = el('button', o[0], 'font-size:28px;margin:6px 10px;background:none;border:0;cursor:pointer');
      b.type = 'button';
      b.onclick = function(){
        rated = result;
        box.textContent = 'شكرًا على رأيك!';
        fetch('/api/feedback', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({level: result.level, accurate: o[1]})}).catch(function(){});
      };
      box.appendChild(b);
    });
    share.insertAdjacentElement('afterend', box);
  }
  var app = document.getElementById('app');
  if (app) new MutationObserver(addRating).observe(app, {childList:true, subtree:true});

  // ---------- تحدي اليوم ----------
  function load(){
    try { return JSON.parse(localStorage.getItem('folshDaily')) || {}; } catch(e) { return {}; }
  }
  function prevDay(day){ return new Date(Date.parse(day) - 86400e3).toISOString().slice(0,10); }

  function authHeaders(){
    return getAccessToken().then(function(token){
      var h = {'Content-Type':'application/json'};
      if (token) h.Authorization = 'Bearer ' + token;
      return h;
    });
  }
  function json(r){ if (!r.ok) throw 0; return r.json(); }

  // زر الربط: يطلع رابط عادي بعد ما يجهز (Safari يمنع فتح نافذة بعد الانتظار)
  function addLink(box, before, headers){
    if (!headers.Authorization) {
      box.insertBefore(el('p', 'سجل دخولك عشان تربط عدادك بتيلقرام.', 'font-size:13px'), before);
      return;
    }
    var b = el('button', '🔗 اربط تيلقرام', BTN);
    b.onclick = function(){
      b.disabled = true;
      fetch('/api/link', {method:'POST', headers:headers}).then(json).then(function(d){
        var a = el('a', 'افتح البوت وأكد الربط', BTN + ';text-align:center;text-decoration:none;box-sizing:border-box');
        a.href = d.url; a.target = '_blank'; a.rel = 'noopener';
        b.replaceWith(a);
      }).catch(function(){ b.disabled = false; b.textContent = 'صار خلل، جرب مرة ثانية'; });
    };
    box.insertBefore(b, before);
  }

  function openDaily(){
    if (document.getElementById('dailyBox')) return;
    var wrap = el('div', '', 'position:fixed;inset:0;z-index:500;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px');
    wrap.id = 'dailyBox';
    var box = el('div', '', 'background:#F3E9D7;color:#2A2318;border-radius:18px;padding:20px;width:100%;max-width:380px');
    var body = el('div', 'لحظة...');
    var close = el('button', 'إغلاق', BTN);
    close.onclick = function(){ wrap.remove(); };
    box.appendChild(el('h3', '🔥 تحدي اليوم'));
    box.appendChild(body);
    box.appendChild(close);
    wrap.appendChild(box);
    document.body.appendChild(wrap);

    function fail(){ body.textContent = 'صار خلل، جرب بعد شوي.'; }
    function done(s){
      body.textContent = '';
      body.appendChild(el('p', s.message, 'white-space:pre-line'));
      body.appendChild(el('p', '🔥 أيامك المتتالية: ' + s.streak));
    }

    authHeaders().then(function(headers){
      return fetch('/api/daily', {headers:headers}).then(json).then(function(d){
        if (!d.linked) addLink(box, close, headers);
        var s = d.linked ? {} : load();
        if (d.linked && d.done) return done(d);
        if (s.day === d.day) return done(s);
        body.textContent = '';
        var q = el('p', d.q); q.dir = 'ltr';
        body.appendChild(q);
        var busy = false;
        d.options.forEach(function(option, i){
          var b = el('button', option, BTN);
          b.onclick = function(){
            if (busy) return;
            busy = true;
            fetch('/api/daily', {method:'POST', headers:headers, body: JSON.stringify({day:d.day, choice:i})})
              .then(json)
              .then(function(a){
                if (a.linked) return done(a);
                var next = {
                  day: d.day,
                  streak: s.day === prevDay(d.day) ? s.streak + 1 : 1,
                  message: (a.correct ? '✅ إجابة صحيحة!' : '❌ غلط. الصحيح: ' + a.answer) + '\n' + a.explainAr
                };
                try { localStorage.setItem('folshDaily', JSON.stringify(next)); } catch(e) {}
                done(next);
              }).catch(fail);
          };
          body.appendChild(b);
        });
      });
    }).catch(fail);
  }

  var daily = el('button', '🔥 تحدي اليوم', 'position:fixed;bottom:16px;left:16px;z-index:300;background:#AE602C;color:#fff;border:0;padding:12px 18px;border-radius:99px;font:inherit;font-size:14px;cursor:pointer');
  daily.type = 'button';
  daily.onclick = openDaily;
  document.body.appendChild(daily);
})();
