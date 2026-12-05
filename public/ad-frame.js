(() => {
  'use strict';
  // Never initialize ads on the application origin or in a standalone tab.
  if (window.top === window.self || window.location.origin !== 'https://ads.orbitboard.in') return;
  const container = document.getElementById('orbitboard-ad-banner');
  if (!container) return;
  const leaderboard = new URLSearchParams(window.location.search).get('format') === 'leaderboard';
  container.style.width = leaderboard ? '728px' : '300px';
  container.style.minHeight = leaderboard ? '90px' : '250px';
  const zoneId = leaderboard ? '12524774' : '12524766';
  const library = document.createElement('script');
  library.id = 'aclib';
  library.src = 'https://acscdn.com/script/aclib.js';
  library.onload = () => {
    if (typeof window.aclib?.runBanner !== 'function') return;
    try {
      window.aclib.runBanner({ zoneId, renderIn: '#orbitboard-ad-banner' });
    } catch (error) {
      console.warn('[OrbitBoard ads] Banner initialization failed', error);
    }
  };
  library.onerror = () => console.warn('[OrbitBoard ads] Banner library could not load');
  document.head.append(library);
})();
