export default function PresetSelector({presets,onSelectPreset}) {
  return <div><p className="text-sm font-medium mb-2">Popular conversions</p><div className="flex flex-wrap gap-2">{presets.map(p=><button key={p.label} type="button" onClick={()=>onSelectPreset(p)} className="min-h-11 rounded-lg border border-[var(--orbit-border)] bg-white dark:bg-stone-800 px-3 text-sm font-medium hover:border-accent-500 hover:text-accent-700 dark:hover:text-accent-300">{p.label}</button>)}</div></div>;
}
