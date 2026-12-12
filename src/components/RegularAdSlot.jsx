import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { COOKIE_CONSENT_EVENT, getConsentStatus, openCookiePreferences } from '../lib/cookieConsent';

function subscribe(callback) {
  window.addEventListener(COOKIE_CONSENT_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(COOKIE_CONSENT_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function DisplayPlacement({ slug }) {
  const placementRef = useRef(null);
  const [format, setFormat] = useState(null);
  useEffect(() => {
    const node = placementRef.current;
    if (!node) return;
    const observer = new ResizeObserver(entries => {
      const width = entries[0].contentRect.width;
      setFormat(width >= 728 ? 'leaderboard' : width >= 300 ? 'rectangle' : null);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const leaderboard = format === 'leaderboard';
  return (
    <aside aria-label="Advertising" className="min-w-0 rounded-2xl ring-1 ring-[var(--orbit-border)] bg-[var(--orbit-surface)] overflow-hidden">
      <div className="flex justify-between items-center px-4 py-2.5 border-b border-[var(--orbit-border)]">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-stone-500">Advertisement</span>
        <button type="button" onClick={openCookiePreferences} className="text-xs text-stone-500 underline">Preferences</button>
      </div>
      <div ref={placementRef} className="flex justify-center bg-stone-50 dark:bg-stone-950/40">
        {format && <iframe key={slug + '-' + format} title="Isolated advertising" src={leaderboard ? "https://ads.orbitboard.in/ad-frame?format=leaderboard" : "https://ads.orbitboard.in/ad-frame"} sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" loading="lazy" width={leaderboard ? 728 : 300} height={leaderboard ? 90 : 250} className="block border-0 shrink-0" />}
      </div>
    </aside>
  );
}

export default function RegularAdSlot({ slug }) {
  const consent = useSyncExternalStore(subscribe, getConsentStatus, () => null);
  // The isolated advertising origin authorizes only the production parent.
  // Staging must not load paid inventory or display a refused iframe.
  if (consent !== 'granted' || typeof window === 'undefined' || window.location.origin !== 'https://orbitboard.in') return null;
  return <DisplayPlacement slug={slug} />;
}
