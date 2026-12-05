import { indiaTax, INDIA_TAX_PERIODS, TAX_VERIFIED_ON } from '../../lib/tax/india.js';
import { useMemo, useState, useEffect } from 'react';
import { ExternalLink } from 'lucide-react';

const num = value => Number.isFinite(Number(value)) ? Math.max(0,Number(value)) : 0;
const money = value => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.max(0, value));

function Field({ label, value, onChange }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-stone-700 dark:text-stone-300">{label}</span>
      <input type="number" min="0" value={value} onChange={e => onChange(e.target.value)} className="orbit-control mt-2 w-full rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 outline-none focus:border-accent-500" />
    </label>
  );
}

function Result({ label, value, highlight = false }) {
  return (
    <div className={`rounded-xl border px-4 py-3 flex items-center justify-between ${highlight ? 'border-blue-300 bg-blue-50 dark:bg-blue-950/40' : 'border-[var(--orbit-border)] bg-white dark:bg-stone-900'}`}>
      <span className="text-sm text-stone-600 dark:text-stone-300">{label}</span>
      <strong className={highlight ? 'text-xl text-blue-800 dark:text-blue-200' : 'text-sm text-stone-900 dark:text-stone-100'}>{value}</strong>
    </div>
  );
}

export default function IndiaIncomeTaxCalculator() {
  const [extra, setExtra] = useState({});
  const [commonDeduction, setCommonDeduction] = useState('0');

  // URL state restoration on mount
  const [income, setIncome] = useState(() => {
    if (typeof window === 'undefined') return '1500000';
    const sp = new URLSearchParams(window.location.search);
    return sp.get('income') || '1500000';
  });
  const [deductions, setDeductions] = useState(() => {
    if (typeof window === 'undefined') return '0';
    const sp = new URLSearchParams(window.location.search);
    return sp.get('deductions') || '0';
  });
  const [regime, setRegime] = useState(() => {
    if (typeof window === 'undefined') return 'new';
    const sp = new URLSearchParams(window.location.search);
    return sp.get('regime') || 'new';
  });
  const [ageBand, setAgeBand] = useState(() => {
    if (typeof window === 'undefined') return 'below60';
    const sp = new URLSearchParams(window.location.search);
    return sp.get('ageBand') || 'below60';
  });
  const [incomeType, setIncomeType] = useState(() => {
    if (typeof window === 'undefined') return 'salary';
    const sp = new URLSearchParams(window.location.search);
    return sp.get('incomeType') || 'salary';
  });
  const [period, setPeriod] = useState(() => { const value = typeof window==='undefined'?'':new URLSearchParams(window.location.search).get('period'); return INDIA_TAX_PERIODS[value] ? value : 'ay2026-27'; });
  const [resident, setResident] = useState(() => typeof window==='undefined'||new URLSearchParams(window.location.search).get('resident') !== 'false');

  // Keep financial inputs on-device; do not put new deduction details in URLs.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp=new URLSearchParams(window.location.search);
    for(const key of ['income','deductions','regime','ageBand','incomeType','period','resident'])sp.delete(key);
    const query=sp.toString();
    window.history.replaceState(null,'',window.location.pathname+(query?'?'+query:'')+window.location.hash);
  }, []);
  const oldDeductions=num(deductions)+Object.values(extra).reduce((sum,v)=>sum+num(v),0);
  const results=useMemo(()=>{
    const gross=num(income);
    return Object.fromEntries(['old','new'].map(mode=>{
      const standardDeduction=incomeType==='salary'?Math.min(mode==='new'?75000:50000,gross):0;
      const claimed=(mode==='old'?oldDeductions:0)+num(commonDeduction);
      const applied=Math.min(Math.max(0,gross-standardDeduction),claimed);
      const taxable=Math.max(0,gross-standardDeduction-applied);
      const taxes=indiaTax(taxable,{regime:mode,ageBand,resident,period});
      return [mode,{gross,standardDeduction,applied,taxable,...taxes,monthly:taxes.total/12}];
    }));
  },[income,incomeType,oldDeductions,commonDeduction,ageBand,resident,period]);
  const result=results[regime]||results.new;
  const sections=[
    ['investments','Eligible savings and investments (PPF, EPF, ELSS, LIC, etc.)'],
    ['health','Eligible health insurance / medical deductions'],
    ['nps','Eligible additional personal NPS deduction'],
    ['housing','Eligible housing loan interest / housing exemptions'],
    ['hra','Eligible HRA and other salary exemptions'],
    ['education','Eligible education loan interest'],
    ['donations','Eligible donation deduction'],
    ['interest','Eligible savings / deposit interest deduction'],
  ];
  return (
    <div className="space-y-5">
      <header><h2 className="text-xl font-bold">Estimate your income tax</h2><p className="text-sm text-stone-600 dark:text-stone-300">Enter annual income and eligible deductions, compare both regimes, then file on the official government portal.</p></header>
      <label className="block text-sm">Income period
        <select aria-label="Income period" className="orbit-control w-full" value={period} onChange={e=>setPeriod(e.target.value)}>{Object.entries(INDIA_TAX_PERIODS).map(([key,rule])=><option key={key} value={key}>{rule.label}</option>)}</select>
      </label>
      <p className="text-xs">Income-tax Act, {INDIA_TAX_PERIODS[period].act}. Rebate section {INDIA_TAX_PERIODS[period].rebateSection}. <a href={INDIA_TAX_PERIODS[period].source} target="_blank" rel="noreferrer">Official rules</a> · verified {TAX_VERIFIED_ON}.</p>

      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Annual gross income (₹)" value={income} onChange={setIncome} />

      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <label className="block">
          <span className="text-sm font-medium text-stone-700 dark:text-stone-300">Income type</span>
          <select value={incomeType} onChange={e => setIncomeType(e.target.value)} className="orbit-control mt-2 w-full rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900">
            <option value="salary">Salary</option>
            <option value="other">Other income</option>
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium text-stone-700 dark:text-stone-300">Tax regime</span>
          <select value={regime} onChange={e => setRegime(e.target.value)} className="orbit-control mt-2 w-full rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900">
            <option value="new">New regime</option>
            <option value="old">Old regime</option>
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium text-stone-700 dark:text-stone-300">Age band</span>
          <select value={ageBand} onChange={e => setAgeBand(e.target.value)} className="orbit-control mt-2 w-full rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900">
            <option value="below60">Below 60</option>
            <option value="senior">60 to 79</option>
            <option value="super">80+</option>
          </select>
        </label>
      </div>

      <label className="rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 px-4 py-3 flex items-center justify-between gap-4">
        <span>
          <span className="block text-sm font-semibold text-stone-800 dark:text-stone-100">Resident individual</span>
          <span className="block mt-1 text-xs text-stone-600 dark:text-stone-300">Used for the ordinary-income rebate eligibility check.</span>
        </span>
        <input type="checkbox" checked={resident} onChange={e => setResident(e.target.checked)} />
      </label>

      <section className="rounded-xl border border-[var(--orbit-border)] p-4 space-y-3">
        <h3 className="font-semibold">Deductions and exemptions</h3>
        <p className="text-sm text-stone-600 dark:text-stone-300">Enter eligible deductible amounts, not the full expense or investment. Check the limits for your selected year. These inputs are estimates, not an eligibility checker. Do not enter the same deduction twice.</p>
        <p className="text-xs">Standard deduction is calculated automatically for salary. <a className="underline" href="https://www.incometax.gov.in/iec/foportal/help/all-topics/tax-payer/individual/deductions-on-which-i-get-tax-benefit" target="_blank" rel="noreferrer">Official deduction guidance</a></p>
        <Field label="Eligible employer NPS or other deductions available in both regimes (₹)" value={commonDeduction} onChange={setCommonDeduction}/>
        <p className="text-xs">Enter only the amount eligible in both regimes. Employer NPS limits can differ; include any additional old-regime-only eligible amount below if applicable. No automatic eligibility or statutory limit checks.</p>
        <details open={regime==='old'?true:undefined} className="space-y-3"><summary className="cursor-pointer font-medium">Old-regime deductions and exemptions · ₹ {money(oldDeductions)}</summary>
          <p className="text-xs">These amounts affect the old regime comparison only. Use the allowable amount after applying the relevant conditions and shared limits.</p>
          <div className="grid sm:grid-cols-2 gap-3">{sections.map(([key,label])=><Field key={key} label={label+' (₹)'} value={extra[key]||''} onChange={value=>setExtra(v=>({...v,[key]:value}))}/>)}<Field label="Other eligible old-regime deductions (₹)" value={deductions} onChange={setDeductions}/></div>
        </details>
      </section>
      <section className="space-y-3"><h3 className="font-semibold">Compare tax regimes</h3>
        <div className="grid sm:grid-cols-2 gap-3">{['old','new'].map(mode=><button type="button" key={mode} aria-pressed={regime===mode} onClick={()=>setRegime(mode)} className={'text-left rounded-xl border p-4 '+(regime===mode?'border-blue-500 bg-blue-50 dark:bg-blue-950/40':'border-[var(--orbit-border)]')}>
          <span className="block text-sm font-medium">{mode==='old'?'Old regime':'New regime'}{results[mode].total<results[mode==='old'?'new':'old'].total?' · Lower estimated tax':''}</span>
          <strong className="block text-2xl mt-2">₹ {money(results[mode].total)}</strong>
          <span className="block text-xs mt-2">Taxable income ₹ {money(results[mode].taxable)}</span>
        </button>)}</div>
        <p className="text-sm">Estimated difference: <strong>₹ {money(Math.abs(results.old.total-results.new.total))}</strong> per year. Check eligibility before choosing a regime.</p>
      </section>
      <h3 className="font-semibold">Tax breakdown · {regime==='old'?'Old':'New'} regime</h3>
      <div className="grid sm:grid-cols-2 gap-3">
        <Result label="Standard deduction" value={`₹ ${money(result.standardDeduction)}`} />
        <Result label="Other deductions and exemptions applied" value={`₹ ${money(result.applied)}`} />
        <Result label="Estimated annual income tax" value={`₹ ${money(result.total)}`} highlight />
        <Result label="Estimated monthly tax" value={`₹ ${money(result.monthly)}`} />
        <Result label="Taxable income used" value={`₹ ${money(result.taxable)}`} />
        <Result label="Rebate including marginal relief" value={`₹ ${money(result.rebate)}`} />
        <Result label="Surcharge" value={`₹ ${money(result.surcharge)}`} />
        <Result label="Health & education cess" value={`₹ ${money(result.cess)}`} />
      </div>

      <section className="rounded-xl border border-[var(--orbit-border)] p-4 space-y-3">
        <h3 className="font-semibold">Ready to file your income tax return?</h3>
        <p className="text-sm">Verify your income, Form 16, AIS and Form 26AS, deductions and tax already paid. File and e-verify your return through the official Income Tax Department portal when required.</p>
        <a href="https://www.incometax.gov.in/iec/foportal/" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-blue-700 text-white px-5 py-3 font-semibold">Go to official e-Filing portal <ExternalLink size={16}/></a>
        <p className="text-xs">Opens the government website. OrbitBoard does not send your calculation inputs or file a return for you.</p>
      </section>
      <p className="text-xs text-stone-600 dark:text-stone-300">Ordinary slab-rate income only. Salary standard deduction is automatic. Deductions are user-entered eligible amounts; statutory limits, special-rate income, capital gains, house-property loss rules, payroll PF and all possible reliefs are not modelled. Estimates are before TDS or advance tax credits and are not a final filing liability.</p>
    </div>
  );
}
