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
  return (
    <aside aria-label="Advertising" className="min-w-0 rounded-2xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 overflow-hidden">
      <div className="flex justify-between items-center px-4 py-2.5 border-b border-[var(--orbit-border)]">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-stone-500">Advertisement</span>
        <button type="button" onClick={openCookiePreferences} className="text-xs text-stone-500 underline">Preferences</button>
      </div>
      {consent === 'granted' ? (
        <iframe key={slug} title="Isolated advertising" src="https://ads.orbitboard.in/ad-frame.html" sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" loading="lazy" className="block w-full h-[250px] border-0" />
      ) : (
        <div className="min-h-[100px] p-4 flex items-center justify-center text-center text-xs text-stone-500 dark:text-stone-400">
          Optional advertising is disabled.
        </div>
      )}
    </aside>
  );
}
