import { useSyncExternalStore } from 'react';
import { COOKIE_CONSENT_EVENT, getConsentStatus, openCookiePreferences } from '../lib/cookieConsent';

function subscribe(callback) {
  window.addEventListener(COOKIE_CONSENT_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(COOKIE_CONSENT_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function subscribeViewport(callback) {
  const query = window.matchMedia('(min-width: 850px) and (max-width: 1199px)');
  query.addEventListener('change', callback);
  return () => query.removeEventListener('change', callback);
}
function getLeaderboardViewport() {
  return window.matchMedia('(min-width: 850px) and (max-width: 1199px)').matches;
}
export default function RegularAdSlot({ slug }) {
  const consent = useSyncExternalStore(subscribe, getConsentStatus, () => null);
  const leaderboard = useSyncExternalStore(subscribeViewport, getLeaderboardViewport, () => false);
  if (consent !== 'granted') return null;
  return (
    <aside aria-label="Advertising" className="min-w-0 rounded-2xl border border-[var(--orbit-border)] bg-[var(--orbit-surface)] overflow-hidden">
      <div className="flex justify-between items-center px-4 py-2.5 border-b border-[var(--orbit-border)]">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-stone-500">Advertisement</span>
        <button type="button" onClick={openCookiePreferences} className="text-xs text-stone-500 underline">Preferences</button>
      </div>
      <div className="flex justify-center bg-stone-50 dark:bg-stone-950/40">
        <iframe key={slug + (leaderboard ? "-leaderboard" : "-rectangle")} title="Isolated advertising" src={leaderboard ? "https://ads.orbitboard.in/ad-frame?format=leaderboard" : "https://ads.orbitboard.in/ad-frame"} sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" loading="lazy" className={leaderboard ? "block w-full max-w-[728px] h-[90px] border-0" : "block w-full max-w-[300px] h-[250px] border-0"} />
      </div>
    </aside>
  );
}
