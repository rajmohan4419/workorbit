import { useState, useMemo, useCallback, useEffect } from 'react';
import { ArrowRight, Share2, Check } from 'lucide-react';
import { useToolShareContext } from '../lib/shareResults';
import {
  TIMEZONES,
  PRESETS,
  getUtcTimestamp,
  formatZoneTime,
  getOffsetMs,
  formatOffsetDiff,
  getInitialDateTime
} from './timezone/timezoneUtils';
import PresetSelector from './timezone/components/PresetSelector';
import SourceZoneCard from './timezone/components/SourceZoneCard';
import DestinationZoneSelector from './timezone/components/DestinationZoneSelector';
import ConversionResultsList from './timezone/components/ConversionResultsList';

export default function GlobalTimeZoneConverter() {
  const { updateSharePayload, openShareModal } = useToolShareContext();
  const initial = useMemo(() => {
    const base = getInitialDateTime();
    if (typeof window === 'undefined') {
      return { ...base, sourceZone: 'Asia/Kolkata', destinations: null };
    }
    try {
      const sp = new URLSearchParams(window.location.search);
      const fromParam = sp.get('from') || sp.get('sourceZone');
      const dateParam = sp.get('date');
      const timeParam = sp.get('time');
      const toParam = sp.get('to') ?? sp.get('dests');

      let validZone = 'Asia/Kolkata';
      if (fromParam && TIMEZONES.some(t => t.id.toLowerCase() === fromParam.toLowerCase())) {
        const found = TIMEZONES.find(t => t.id.toLowerCase() === fromParam.toLowerCase());
        if (found) validZone = found.id;
      }

      let validDate = base.date;
      if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
        validDate = dateParam;
      }

      let validTime = base.time;
      if (timeParam && /^\d{1,2}:\d{2}(?::\d{2})?$/.test(timeParam)) {
        validTime = timeParam.replace(/^\d:/,'0validTime = timeParam.padStart(5, '0');');
      }

      let validDests = null;
      if (toParam !== null) {
        const rawList = toParam.split(',').map(s => s.trim().toLowerCase());
        const matched = TIMEZONES.filter(t => rawList.includes(t.id.toLowerCase())).map(t => t.id);
        validDests = matched.filter(id=>id!==validZone);
      }

      return {
        date: validDate,
        time: validTime,
        sourceZone: validZone,
        destinations: validDests,
      };
    } catch {
      return { ...base, sourceZone: 'Asia/Kolkata', destinations: null };
    }
  }, []);

  const [sourceDate, setSourceDate] = useState(initial.date);
  const [sourceTime, setSourceTime] = useState(initial.time);
  const [sourceZone, setSourceZone] = useState(initial.sourceZone);
  const [selectedDestinations, setSelectedDestinations] = useState(initial.destinations ?? [
    'America/New_York',
    'America/Los_Angeles',
    'Europe/London',
    'Europe/Berlin',
    'Asia/Dubai',
    'Asia/Singapore',
    'Asia/Tokyo',
    'Australia/Sydney'
  ]);
  const destinations = useMemo(()=>selectedDestinations.filter(id=>id!==sourceZone),[selectedDestinations,sourceZone]);
  const [filterQuery, setFilterQuery] = useState('');
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedSingle, setCopiedSingle] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      params.set('from', sourceZone);
      params.set('date', sourceDate);
      params.set('time', sourceTime);
      params.set('to', destinations.join(','));
      const newUrl = `${window.location.pathname}?${params.toString()}`;
      window.history.replaceState(null, '', newUrl);
    } catch {
      // ignore
    }
  }, [sourceZone, sourceDate, sourceTime, destinations]);

  const handleCopyShareLink = useCallback(async () => {
    const params = new URLSearchParams();
    if (sourceZone) params.set('from', sourceZone);
    if (sourceDate) params.set('date', sourceDate);
    if (sourceTime) params.set('time', sourceTime);
    params.set('to', destinations.join(','));
    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // fallback
    }
  }, [sourceZone, sourceDate, sourceTime, destinations]);

  const resetToNow = useCallback(() => {
    const now = formatZoneTime(new Date(),sourceZone);
    setSourceDate(now.localDateStr);
    setSourceTime(now.timeStr);
  }, [sourceZone]);

  const sourceUtcDate = useMemo(() => {
    if (!sourceDate || !sourceTime) return null;
    const [y, m, d] = sourceDate.split('-').map(Number);
    const [h, min, sec=0] = sourceTime.split(':').map(Number);
    if (!y || !m || !d || !Number.isInteger(h) || !Number.isInteger(min) || h<0 || h>23 || min<0 || min>59 || !Number.isInteger(sec) || sec<0 || sec>59) return null;
    const calendar=new Date(Date.UTC(y,m-1,d));
    if(calendar.getUTCFullYear()!==y||calendar.getUTCMonth()!==m-1||calendar.getUTCDate()!==d)return null;
    const instant=getUtcTimestamp(y,m,d,h,min,sourceZone,sec);
    const local=formatZoneTime(instant,sourceZone);
    return local.year===y&&local.month===m&&local.day===d&&local.hour===h&&local.minute===min&&local.second===sec?instant:null;
  }, [sourceDate, sourceTime, sourceZone]);

  const sourceInfo = useMemo(() => {
    return sourceUtcDate ? formatZoneTime(sourceUtcDate, sourceZone) : null;
  }, [sourceUtcDate, sourceZone]);

  const sourceOffsetMs = useMemo(() => {
    return sourceUtcDate ? getOffsetMs(sourceUtcDate, sourceZone) : 0;
  }, [sourceUtcDate, sourceZone]);

  const conversions = useMemo(() => {
    if (!sourceInfo) return [];
    return destinations.map(destId => {
      const tzObj = TIMEZONES.find(t => t.id === destId) || { id: destId, name: destId, city: destId, region: '' };
      const info = formatZoneTime(sourceUtcDate, destId);
      const destOffsetMs = getOffsetMs(sourceUtcDate, destId);
      const diffMs = destOffsetMs - sourceOffsetMs;
      const diffText = formatOffsetDiff(diffMs);

      // Day difference relative to source local date
      const sourceDateVal = Date.UTC(sourceInfo.year, sourceInfo.month - 1, sourceInfo.day);
      const destDateVal = Date.UTC(info.year, info.month - 1, info.day);
      const dayDiff = Math.round((destDateVal - sourceDateVal) / (1000 * 60 * 60 * 24));

      let dayBadge = 'Same day';
      if (dayDiff > 0) dayBadge = `+${dayDiff} day (${info.formatted.split(',')[0]})`;
      else if (dayDiff < 0) dayBadge = `${dayDiff} day (${info.formatted.split(',')[0]})`;

      return {
        tzObj,
        info,
        diffText,
        dayBadge,
        dayDiff,
        destOffsetMs
      };
    });
  }, [destinations, sourceUtcDate, sourceOffsetMs, sourceInfo]);

  const toggleDestination = useCallback((id) => {
    setSelectedDestinations(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  }, []);

  const selectPreset = useCallback((preset) => {
    setSourceZone(preset.source);
    setSelectedDestinations(preset.destinations);
  }, []);

  const copyAllText = useMemo(() => {
    if (!sourceInfo) return '';
    const srcObj = TIMEZONES.find(t => t.id === sourceZone);
    const lines = [
      `Global Time Zone Conversion`,
      `Source: ${sourceInfo.formatted} (${srcObj?.name || sourceZone})`,
      `---`
    ];
    conversions.forEach(c => {
      lines.push(`• ${c.tzObj.name} (${c.info.tzName}): ${c.info.formatted} [${c.diffText}]`);
    });
    return lines.join('\n');
  }, [sourceZone, sourceInfo, conversions]);

  useEffect(() => {
    if (!conversions.length) { updateSharePayload(null); return; }
    updateSharePayload({
      presentation: 'time-comparison',
      headlineMetric: sourceInfo.formatted,
      subMetrics: conversions.slice(0,3).map(c=>({label:c.tzObj.city,value:c.info.timeStr+' '+c.info.tzName})),
      summaryText: copyAllText,
      queryParams:{from:sourceZone,date:sourceDate,time:sourceTime,to:destinations.join(',')},
    });
  }, [conversions,sourceInfo,copyAllText,sourceZone,sourceDate,sourceTime,destinations,updateSharePayload]);

  const handleCopyAll = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(copyAllText);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      // fallback if clipboard fails
    }
  }, [copyAllText]);

  const handleCopySingle = useCallback(async (tzId, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSingle(tzId);
      setTimeout(() => setCopiedSingle(null), 2000);
    } catch {
      // fallback
    }
  }, []);

  const filteredZones = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return TIMEZONES;
    return TIMEZONES.filter(tz =>
      tz.name.toLowerCase().includes(q) ||
      tz.id.toLowerCase().includes(q) ||
      tz.city.toLowerCase().includes(q) ||
      tz.region.toLowerCase().includes(q)
    );
  }, [filterQuery]);

  const handleSelectAllDestinations = useCallback(() => {
    setSelectedDestinations(TIMEZONES.filter(t=>t.id!==sourceZone).map(t=>t.id));
  }, [sourceZone]);

  const handleDeselectAllDestinations = useCallback(() => {
    setSelectedDestinations([]);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-2xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 shadow-xs">
        <div>
          <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">Compare time zones</h3>
          <p className="text-xs text-stone-500 dark:text-stone-400">Choose a source time, then select cities to see their local times instantly.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!sourceInfo}
            onClick={handleCopyShareLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-accent-50 dark:bg-accent-950/50 text-accent-700 dark:text-accent-300 border border-accent-200 dark:border-accent-800 hover:bg-accent-100 dark:hover:bg-accent-900/50 transition cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check size={14} className="text-emerald-500" />
                <span>Link Copied!</span>
              </>
            ) : (
              <>
                <Share2 size={14} />
                <span>Copy Shareable Link</span>
              </>
            )}
          </button>
          <button
            type="button"
            disabled={!conversions.length}
            onClick={() => openShareModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-750 text-stone-800 dark:text-stone-200 border border-[var(--orbit-border)] transition cursor-pointer shadow-2xs"
          >
            <Share2 size={14} />
            <span>Share converted times</span>
          </button>
        </div>
      </div>

      {/* Quick Presets / Conversion Examples */}
      <PresetSelector presets={PRESETS} onSelectPreset={selectPreset} />

      {/* Source Timezone & Date/Time Selectors */}
      <SourceZoneCard
        sourceZone={sourceZone}
        setSourceZone={setSourceZone}
        sourceDate={sourceDate}
        setSourceDate={setSourceDate}
        sourceTime={sourceTime}
        setSourceTime={setSourceTime}
        timezones={TIMEZONES}
        onResetToNow={resetToNow}
        formattedSourceTime={sourceInfo?.formatted || 'Enter a valid date and time in this zone.'}
      />

      {!sourceInfo&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">This source time is invalid or does not exist due to a daylight saving transition. Choose another time.</p>}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-4 items-start">
        <div className="min-w-0">
          <DestinationZoneSelector
            selectedDestinations={destinations}
            conversions={conversions}
            sourceZone={sourceZone}
            filteredZones={filteredZones}
            filterQuery={filterQuery}
            setFilterQuery={setFilterQuery}
            onSelectAll={handleSelectAllDestinations}
            onDeselectAll={handleDeselectAllDestinations}
            onToggleDestination={toggleDestination}
          />
        </div>
        <div className="min-w-0">
          <ConversionResultsList
            conversions={conversions}
            copiedAll={copiedAll}
            copiedSingle={copiedSingle}
            onCopyAll={handleCopyAll}
            onCopySingle={handleCopySingle}
          />
        </div>
      </div>

      <div className="rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 text-sm text-stone-600 dark:text-stone-300 space-y-2">
        <p className="font-semibold text-stone-700 dark:text-stone-200 flex items-center gap-1.5">
          <ArrowRight size={14} className="text-accent-400" /> Daylight Saving Time (DST) Awareness
        </p>
        <p>
          Calculations use real IANA time zones (e.g., <code className="text-stone-700 dark:text-stone-200">America/New_York</code>, <code className="text-stone-700 dark:text-stone-200">Europe/London</code>, <code className="text-stone-700 dark:text-stone-200">Asia/Kolkata</code>). Daylight saving time transitions (such as EDT/EST, BST/GMT, AEDT/AEST) are evaluated dynamically based on the specific date you select.
        </p>
      </div>
    </div>
  );
}
