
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
})();
