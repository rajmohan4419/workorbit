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

export default function RegularAdSlot({ slug }) {
  const consent = useSyncExternalStore(subscribe, getConsentStatus, () => null);
  if (consent !== 'granted') return null;
  return (
    <aside aria-label="Advertising" className="min-w-0 rounded-2xl border border-[var(--orbit-border)] bg-[var(--orbit-surface)] overflow-hidden">
      <div className="flex justify-between items-center px-4 py-2.5 border-b border-[var(--orbit-border)]">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-stone-500">Advertisement</span>
        <button type="button" onClick={openCookiePreferences} className="text-xs text-stone-500 underline">Preferences</button>
      </div>
      <div className="flex justify-center bg-stone-50 dark:bg-stone-950/40">
        <iframe key={slug} title="Isolated advertising" src="https://ads.orbitboard.in/ad-frame" sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" loading="lazy" className="block w-full max-w-[300px] h-[250px] border-0" />
      </div>
    </aside>
  );
}
