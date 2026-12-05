import { Clock, RotateCcw } from 'lucide-react';
const control='orbit-control w-full min-w-0 rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100';
export default function SourceZoneCard({sourceZone,setSourceZone,sourceDate,setSourceDate,sourceTime,setSourceTime,timezones,onResetToNow,formattedSourceTime}) {
  return <section className="rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 font-semibold"><Clock size={16}/>1. Set source time</h3>
      <button type="button" onClick={onResetToNow} className="inline-flex items-center gap-2 rounded-lg border border-[var(--orbit-border)] px-3 min-h-11 text-sm font-medium"><RotateCcw size={14}/>Use current time</button>
    </div>
    <div className="grid sm:grid-cols-3 gap-3">
      <label className="block min-w-0 text-sm font-medium">Source city / time zone<select value={sourceZone} onChange={e=>setSourceZone(e.target.value)} className={control}>{timezones.map(tz=><option key={tz.id} value={tz.id}>{tz.city} — {tz.name}</option>)}</select></label>
      <label className="block min-w-0 text-sm font-medium">Date<input type="date" value={sourceDate} onChange={e=>setSourceDate(e.target.value)} className={control}/></label>
      <label className="block min-w-0 text-sm font-medium">Time<input type="time" step="1" value={sourceTime} onChange={e=>setSourceTime(e.target.value)} className={control}/></label>
    </div>
    <div className="flex flex-wrap justify-between gap-2 rounded-lg border border-accent-200 dark:border-accent-800 bg-accent-50 dark:bg-accent-950/30 p-3 text-sm"><span>Source time</span><strong>{formattedSourceTime}</strong></div>
  </section>;
}
