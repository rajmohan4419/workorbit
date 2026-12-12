import { useMemo, useState, useEffect } from 'react';
import { Share2 } from 'lucide-react';
import { useToolShareContext } from '../../lib/shareResults';

import { COUNTRIES, US_STATUSES, calculateGlobalIncomeTax } from '../../engines/globalIncomeTax';

export default function GlobalIncomeTaxCalculator() {
  const { updateSharePayload, openShareModal } = useToolShareContext();

  const [country, setCountry] = useState(() => {
    if (typeof window === 'undefined') return 'us';
    const sp = new URLSearchParams(window.location.search);
    return Object.hasOwn(COUNTRIES,sp.get('country')) ? sp.get('country') : 'us';
  });
  const [income, setIncome] = useState(() => {
    if (typeof window === 'undefined') return '100000';
    const sp = new URLSearchParams(window.location.search);
    return sp.get('income') || '100000';
  });
  const [status, setStatus] = useState(() => {
    if (typeof window === 'undefined') return 'single';
    const sp = new URLSearchParams(window.location.search);
    return Object.hasOwn(US_STATUSES,sp.get('status')) ? sp.get('status') : 'single';
  });

  // Sync to URL state
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const sp = new URLSearchParams(window.location.search);
      sp.set('country', country);
      sp.set('income', income);
      if (country === 'us') sp.set('status', status);
      else sp.delete('status');
      window.history.replaceState(null, '', `${window.location.pathname}?${sp.toString()}`);
    } catch {
      // ignore
    }
  }, [country, income, status]);

  const result = useMemo(() => calculateGlobalIncomeTax(country,income,status), [country,income,status]);

  const format = value => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.max(0, value));

  // Live Result Share Context Registration
  useEffect(() => {
    if (!result) { updateSharePayload(null); return; }
    const curr = COUNTRIES[country]?.currency || '$';
    const countryLabel = COUNTRIES[country]?.name?.split('—')?.[0]?.trim() || country.toUpperCase();
    updateSharePayload({
      headlineMetric: `${curr} ${format(result.tax)} Total Tax`,
      subMetrics: [
        { label: 'Jurisdiction', value: countryLabel },
        { label: 'Effective Rate', value: `${result.effective.toFixed(1)}%` },
        { label: 'Taxable Base', value: `${curr} ${format(result.taxable)}` },
      ],
      summaryText: `Estimated ${countryLabel} tax of ${curr} ${format(result.tax)} on ${curr} ${format(result.gross)} (${result.effective.toFixed(1)}% effective rate)`,
      queryParams: { country, income, status: country === 'us' ? status : undefined },
    });
  }, [country, income, status, result, updateSharePayload]);

  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="text-sm font-medium text-stone-700 dark:text-stone-300">Country</span>
          <select value={country} onChange={e => setCountry(e.target.value)} className="orbit-control mt-2 w-full rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-slate-950">
            {Object.entries(COUNTRIES).map(([key, item]) => <option key={key} value={key}>{item.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium text-stone-700 dark:text-stone-300">{['us','uk'].includes(country)?'Annual income before standard deduction / personal allowance':'Taxable or chargeable annual income'} ({COUNTRIES[country].currency})</span>
          <input type="number" min="0" value={income} onChange={e => setIncome(e.target.value)} className="orbit-control mt-2 w-full rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-slate-950 outline-none focus:border-accent-500" />
        </label>
      </div>

      {country === 'us' && (
        <label className="block">
          <span className="text-sm font-medium text-stone-700 dark:text-stone-300">US filing status</span>
          <select value={status} onChange={e => setStatus(e.target.value)} className="orbit-control mt-2 w-full rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-slate-950">
            {Object.entries(US_STATUSES).map(([key,label])=><option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      )}

      {result ? <div className="grid sm:grid-cols-2 gap-3">
        <div className="rounded-xl border border-accent-500/40 bg-accent-50 dark:bg-accent-950/20 px-4 py-3 flex items-center justify-between">
          <span className="text-sm text-stone-600 dark:text-slate-400">Estimated income tax</span>
          <strong className="text-lg text-accent-700 dark:text-accent-300">{COUNTRIES[country].currency} {format(result.tax)}</strong>
        </div>
        <div className="rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-slate-950 px-4 py-3 flex items-center justify-between">
          <span className="text-sm text-stone-600 dark:text-slate-400">Effective tax rate</span>
          <strong className="text-sm text-stone-900 dark:text-white">{result.effective.toFixed(2)}%</strong>
        </div>
        <div className="rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-slate-950 px-4 py-3 flex items-center justify-between">
          <span className="text-sm text-stone-600 dark:text-slate-400">Taxable income</span>
          <strong className="text-sm text-stone-900 dark:text-white">{COUNTRIES[country].currency} {format(result.taxable)}</strong>
        </div>
      </div> : <p role="status" className="text-sm text-red-700 dark:text-red-300">Enter a valid non-negative annual income.</p>}

      <button
        type="button"
        disabled={!result}
        onClick={() => openShareModal()}
        className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-[var(--orbit-border)] bg-slate-900 hover:bg-slate-850 text-xs sm:text-sm font-semibold text-slate-100 hover:text-accent-400 hover:border-accent-500/40 transition shadow-sm cursor-pointer active:scale-[0.98]"
      >
        <Share2 size={15} className="text-accent-400" />
        <span>Share Tax Result Scorecard</span>
      </button>

      <div className="rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-slate-950 p-4 text-sm text-stone-600 dark:text-slate-400 space-y-2">
        <p>{COUNTRIES[country].note}</p>
        <p>This is a simplified income-tax estimator, not a complete tax return calculation. Deductions, credits, social insurance, local taxes and special-rate income can materially change actual liability.</p>
      </div>
    </div>
  );
}
