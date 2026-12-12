import { useRef, useState } from 'react';
import { Share2 } from 'lucide-react';
import { isMeteredDocument } from '../../lib/monetization/documentFormat';
import { shareGeneratedFile } from '../../lib/shareGeneratedFile';

export default function ShareGeneratedFileButton({ blob, filename, disabled = false, className = '', onStatus, label = 'Share file' }) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const pending = useRef(false);
  if (!blob?.size || !filename || isMeteredDocument(filename, blob.type)) return null;

  const report = message => {
    setFeedback(message);
    onStatus?.(message);
  };

  const share = async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    report('');
    try {
      const outcome = await shareGeneratedFile(blob, filename);
      if (outcome === 'unsupported') report('File sharing is not supported here. Download the file and attach it in your preferred app.');
      if (outcome === 'failed' || outcome === 'unavailable') report('Unable to share this file. Download it and attach it manually.');
      if (outcome === 'shared') report('File passed to your device’s share menu.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <div className={`min-w-0 ${className}`}>
      <button type="button" disabled={disabled || busy} onClick={share}
        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 h-11 min-h-[44px] rounded-xl border border-accent-500 text-accent-700 dark:text-accent-300 bg-white dark:bg-stone-900 hover:bg-accent-50 dark:hover:bg-accent-950 text-sm font-semibold disabled:opacity-50">
        <Share2 size={16} aria-hidden="true" /> {busy ? 'Opening share menu…' : label}
      </button>
      {!onStatus && feedback && <p role="status" className="mt-2 text-xs text-stone-600 dark:text-stone-300">{feedback}</p>}
    </div>
  );
}
