import { useSyncExternalStore } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { getSoundPreference, setSoundPreference, subscribeSound, unlockSound } from '../../lib/feedback/sound';

export default function SoundPreferenceButton({ className = '' }) {
  const enabled = useSyncExternalStore(subscribeSound, getSoundPreference, () => false);
  return <button type="button" aria-label="Task feedback sound" aria-pressed={enabled}
    title={enabled ? 'Turn task sounds off' : 'Turn task sounds on'}
    onClick={() => { setSoundPreference(!enabled); unlockSound(); }}
    className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-[var(--orbit-border)] px-3 text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 ${className}`}>
    {enabled ? <Volume2 size={16} aria-hidden="true"/> : <VolumeX size={16} aria-hidden="true"/>}
    <span>Sound {enabled ? 'on' : 'off'}</span>
  </button>;
}
