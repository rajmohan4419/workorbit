import { Copy, Check } from 'lucide-react';
import ConversionResultsCard from './ConversionResultsCard';
export default function ConversionResultsList({conversions,copiedAll,copiedSingle,onCopyAll,onCopySingle}) {
  return <section id="timezone-results" className="rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 space-y-3 scroll-mt-20">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">3. Converted times <span className="text-sm font-normal text-stone-600 dark:text-stone-300">({conversions.length})</span></h3>
      {!!conversions.length&&<button type="button" onClick={onCopyAll} className="inline-flex items-center gap-2 min-h-11 rounded-lg bg-accent-600 px-3 text-sm font-semibold text-white">{copiedAll?<Check size={14}/>:<Copy size={14}/>} {copiedAll?'Copied!':'Copy all times'}</button>}
    </div>
    <p className="text-xs text-stone-600 dark:text-stone-300" role="status">{conversions.length?conversions.length+' local times. Updates automatically.':'Select a destination to see its converted time.'}</p>
    <div className="grid gap-2">{conversions.map(c=><ConversionResultsCard key={c.tzObj.id} conversion={c} isCopied={copiedSingle===c.tzObj.id} onCopySingle={onCopySingle}/>)}</div>
  </section>;
}
