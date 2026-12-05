import { Globe, Search } from 'lucide-react';
export default function DestinationZoneSelector({selectedDestinations,sourceZone,filteredZones,filterQuery,setFilterQuery,onSelectAll,onDeselectAll,onToggleDestination,conversions=[]}) {
  const times=new Map(conversions.map(c=>[c.tzObj.id,c]));
  return <section className="rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 space-y-3">
    <h3 className="flex items-center gap-2 font-semibold"><Globe size={16}/>2. Choose destinations ({selectedDestinations.length})</h3>
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={onSelectAll} className="min-h-11 px-3 rounded-lg border border-[var(--orbit-border)] text-sm">Select all</button>
      <button type="button" onClick={onDeselectAll} className="min-h-11 px-3 rounded-lg border border-[var(--orbit-border)] text-sm">Clear selection</button>
      <a href="#timezone-results" className="min-h-11 inline-flex items-center px-2 text-sm text-accent-700 dark:text-accent-300">View results ↓</a>
    </div>
    <div className="relative"><Search size={16} className="absolute left-3 top-3.5 text-stone-500"/><input type="search" aria-label="Search cities or time zones" value={filterQuery} onChange={e=>setFilterQuery(e.target.value)} placeholder="Search cities or time zones" className="w-full min-h-11 rounded-lg border border-[var(--orbit-border)] bg-white dark:bg-stone-800 pl-9 pr-3 text-sm"/></div>
    <div className="grid gap-2 max-h-64 overflow-y-auto pr-1">
      {filteredZones.map(tz=>{
        const isSource=tz.id===sourceZone,checked=selectedDestinations.includes(tz.id),result=times.get(tz.id);
        return <label key={tz.id} className={'flex items-center gap-3 p-2.5 rounded-lg border min-h-12 '+(checked?'border-accent-400 bg-accent-50 dark:bg-accent-950/30':'border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-800')+(isSource?' opacity-60':' cursor-pointer')}>
          <input type="checkbox" disabled={isSource} checked={checked} onChange={()=>onToggleDestination(tz.id)} className="shrink-0 accent-blue-600"/>
          <span className="flex-1 min-w-0"><span className="block text-sm font-medium">{tz.city}{isSource?' (source)':''}</span><span className="block text-xs text-stone-600 dark:text-stone-300">{tz.name}</span></span>
          {result&&<span className="shrink-0 text-sm font-semibold tabular-nums text-accent-700 dark:text-accent-300">{result.info.timeStr}{result.dayDiff!==0&&<span className="block text-xs">{result.dayDiff>0?'Next day':'Previous day'}</span>}</span>}
        </label>;
      })}
      {!filteredZones.length&&<p className="text-sm text-stone-600 dark:text-stone-300">No matching destinations.</p>}
    </div>
  </section>;
}
