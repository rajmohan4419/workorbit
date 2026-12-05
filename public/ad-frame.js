(() => {
  'use strict';
  // Never initialize ads on the application origin or in a standalone tab.
  if (window.top === window.self || window.location.origin !== 'https://ads.orbitboard.in') return;
  const container = document.getElementById('orbitboard-ad-banner');
  if (!container) return;
  const library = document.createElement('script');
  library.id = 'aclib';
  library.src = 'https://acscdn.com/script/aclib.js';
  library.onload = () => {
    if (typeof window.aclib?.runBanner !== 'function') return;
    try {
      window.aclib.runBanner({ zoneId: '12524766', renderIn: '#orbitboard-ad-banner' });
    } catch (error) {
      console.warn('[OrbitBoard ads] Banner initialization failed', error);
    }
  };
  library.onerror = () => console.warn('[OrbitBoard ads] Banner library could not load');
  document.head.append(library);
})();
