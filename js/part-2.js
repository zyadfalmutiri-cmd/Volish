
  // ---- Bridge between the new landing page and the Volish assessment engine ----
  const APP_PATHS = ['/warmup','/session','/report','/dashboard','/history','/settings','/plan'];

  function openVolishApp(){
    const overlay = document.getElementById('appOverlay');
    overlay.classList.add('visible');
    document.body.style.overflow = 'hidden';
    // Skip the redundant "what is Volish" intro card (the landing page
    // already explains the product) and jump straight into the mic-check
    // / warmup screen, exactly like clicking the old app's own start button.
    if(typeof state !== 'undefined' && state.screen === 'intro' && !hasSavedSession()){
      state.warmupDone = false;
      state.warmupText = '';
      state.warmupInterim = '';
      state.warmupRecording = false;
      goTo('warmup');
    }
  }
  function closeVolishApp(){
    const overlay = document.getElementById('appOverlay');
    overlay.classList.remove('visible');
    document.body.style.overflow = '';
  }

  document.querySelectorAll('.cta-btn').forEach(function(btn){
    btn.addEventListener('click', function(e){
      e.preventDefault();
      openVolishApp();
    });
  });

  const closeBtn = document.getElementById('appCloseBtn');
  if(closeBtn) closeBtn.addEventListener('click', closeVolishApp);

  // Deep-link / resume handling: if the page loads directly on an app URL,
  // or there's an in-progress saved session, open the overlay on load. In
  // the saved-session case we deliberately do NOT skip to warmup (the
  // resume banner on the intro screen needs to be shown first).
  function shouldOpenAppOnLoad(){
    const p = location.pathname;
    if(APP_PATHS.some(function(ap){ return p === ap || p.indexOf(ap + '/') === 0; })) return true;
    try{ if(localStorage.getItem('volish_saved_session')) return true; }catch(e){}
    return false;
  }
  if(shouldOpenAppOnLoad()){
    document.getElementById('appOverlay').classList.add('visible');
    document.body.style.overflow = 'hidden';
  }
