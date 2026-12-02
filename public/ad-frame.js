(() => {
  'use strict';
  // Never load vendor scripts in a top-level or non-isolated document.
  if (window.top === window.self || window.origin !== 'null') return;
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
    if (typeof window.aclib?.runAutoTag === 'function') window.aclib.runAutoTag({ zoneId: 'q7e7hb3ebu' });
  };
  document.head.append(library);
})();
