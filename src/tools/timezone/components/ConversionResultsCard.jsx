import { Copy, Check } from 'lucide-react';
export default function ConversionResultsCard({conversion,isCopied,onCopySingle}) {
  const {tzObj,info,diffText,dayBadge}=conversion;
  return <article className="rounded-lg border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-800 p-3 flex flex-wrap items-center justify-between gap-2">
    <div className="min-w-0 flex-1"><p className="font-semibold text-sm">{tzObj.city}</p><p className="text-xs text-stone-600 dark:text-stone-300">{info.tzName} · {diffText} relative to source</p><p className="text-xs text-stone-600 dark:text-stone-300">{info.localDateStr} · {dayBadge}</p></div>
    <strong className="text-lg tabular-nums text-accent-700 dark:text-accent-300">{info.timeStr}</strong>
    <button type="button" onClick={()=>onCopySingle(tzObj.id,tzObj.city+': '+info.formatted+' ('+diffText+')')} aria-label={'Copy '+tzObj.city+' converted time'} className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-lg border border-[var(--orbit-border)]">{isCopied?<Check size={16}/>:<Copy size={16}/>}</button>
  </article>;
}
