(() => {
  'use strict';
  if (location.hostname !== 'discover.orbitboard.in') return;
  const key = 'orbitboard:discovery-ad-consent';
  const status = document.getElementById('ad-status');
  let started = false;
  function consent() {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function loadAds() {
    if (started || consent() !== 'granted') return;
    started = true;
    status.textContent = 'Advertising enabled.';
    const monetag = document.createElement('script');
    monetag.src = 'https://quge5.com/88/tag.min.js';
    monetag.dataset.zone = '319098';
    monetag.async = true;
    monetag.setAttribute('data-cfasync', 'false');
    document.head.append(monetag);
    const library = document.createElement('script');
    library.id = 'aclib';
    library.src = 'https://acscdn.com/script/aclib.js';
    library.onload = () => {
      if (consent() === 'granted' && typeof window.aclib?.runAutoTag === 'function') {
        window.aclib.runAutoTag({ zoneId: 'q7e7hb3ebu' });
      }
    };
    document.head.append(library);
  }
  function choose(value) {
    try { localStorage.setItem(key, value); }
    catch { status.textContent = 'Unable to save preferences. Advertising remains disabled.'; return; }
    if (value === 'granted') loadAds();
    else if (started) location.reload();
    else status.textContent = 'Advertising disabled.';
  }
  document.getElementById('allow-ads').addEventListener('click', () => choose('granted'));
  document.getElementById('deny-ads').addEventListener('click', () => choose('essential'));
  window.addEventListener('storage', e => {
    if (e.key === key && consent() !== 'granted' && started) location.reload();
  });
  if (consent() === 'granted') loadAds();
  else status.textContent = 'Advertising disabled until you opt in.';
})();
