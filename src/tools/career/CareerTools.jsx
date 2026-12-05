import { estimateSalary, annualProfessionalTax, PT_STATES, MANUAL_PT_STATES, PT_SOURCE, EPF_SOURCE } from '../../engines/salaryEstimate.js';
import { downloadBlob } from '../../lib/toolFormat';
import { useRef } from 'react';
import { elapsedExperience } from '../../engines/experience';
import { calculateTaxSlabs } from '../finance/payslipEngine.js';
import { useState, useMemo, useEffect } from 'react';
import { Field, Result } from '../../components/tools/ToolFields';
import { money, num } from '../../lib/toolFormat';
import { getToolParams } from '../../data/toolParams';
import { CopyResultLink } from '../../components/tools/CopyResultLink';

const calculateNewTax = taxable => calculateTaxSlabs(taxable, 'new');
const calculateOldTax = taxable => calculateTaxSlabs(taxable, 'old');

export function SalaryCalculator({params}={}) {
  const init=()=>({...getToolParams('ctc-to-inhand'),...(params?{ctc:String(params.ctcAnnual??1200000),basicPct:String(params.basicPct??40),regime:params.regime??'new'}:{})});
  const [ctc,setCtc]=useState(()=>init().ctc);
  const [basicPct,setBasicPct]=useState(()=>init().basicPct);
  const [variable,setVariable]=useState(()=>init().variable);
  const [gratuity,setGratuity]=useState(()=>init().gratuity);
  const [pfMode,setPfMode]=useState(()=>init().pfCap==='false'?'full':'capped');
  const [pfWages,setPfWages]=useState('');
  const [regime,setRegime]=useState(()=>init().regime==='old'?'old':'new');
  const [state,setState]=useState(()=>PT_STATES.includes(init().state)?init().state:init().state==='none'?'none':'Karnataka');
  const [manualPt,setManualPt]=useState('');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [authorized,setAuthorized]=useState(null);
  const pending=useRef(null);
  const result=useMemo(()=>estimateSalary({ctc,basicPct,variable,gratuity,pfMode,pfWages,regime,state,manualPt}),[ctc,basicPct,variable,gratuity,pfMode,pfWages,regime,state,manualPt]);
  const signature=JSON.stringify({ctc,basicPct,variable,gratuity,pfMode,pfWages,regime,state,manualPt});
  useEffect(()=>{
    const record=e=>{
      if(pending.current?.blob===e.detail?.blob){setAuthorized(pending.current);pending.current=null;setMessage('PDF download started. You can now share the same PDF privately.');}
    };
    const reset=()=>{pending.current=null;setAuthorized(null);};
    window.addEventListener('orbitboard:salary-pdf-authorized',record);
    window.addEventListener('orbitboard:download-owner-changed',reset);
    return()=>{window.removeEventListener('orbitboard:salary-pdf-authorized',record);window.removeEventListener('orbitboard:download-owner-changed',reset);};
  },[]);
  const fmt=n=>'INR '+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2,minimumFractionDigits:2});
  const rows=result?[
    ['Annual CTC',result.annualCtc],['Employer EPF included in CTC',result.employerPf],['Gratuity included in CTC',result.annualGratuity],['Variable pay (assumed paid annually)',result.annualVariable],['Regular gross salary',result.fixedGross],['Employee EPF',result.employeePf],['Professional tax',result.pt],['Income tax and cess',result.incomeTax],['Standard deduction (tax only)',result.standardDeduction],['Taxable salary',result.taxable],['Regular monthly take-home (average)',result.monthlyTakeHome],['Annual take-home including variable pay',result.annualTakeHome]
  ]:[];
  const pdf=async()=>{
    if(!result||busy)return;
    setBusy(true);setMessage('');
    try{
      const {PDFDocument,StandardFonts,rgb}=await import('pdf-lib');
      const doc=await PDFDocument.create();
      const page=doc.addPage([595,842]);
      const normal=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
      const ink=rgb(.09,.13,.21),blue=rgb(.13,.32,.68);
      const draw=(s,x,y,size=10,font=normal,color=ink)=>page.drawText(s,{x,y,size,font,color});
      draw('OrbitBoard',40,795,20,bold,blue);
      draw('Salary & Take-Home Estimate',40,758,21,bold);
      draw('Annualized projection | Tax Year 2026-27 | Not a payslip or offer letter',40,735,10);
      draw('Work jurisdiction: '+(state==='none'?'Other (manual)':state),40,710);
      draw('Tax regime: '+regime+' | PF method: '+pfMode+' | Monthly PF wage: '+fmt(result.wages),40,692);
      draw('Regular monthly take-home',40,655,12,bold);
      draw(fmt(result.monthlyTakeHome),40,628,23,bold,blue);
      let y=590;
      for(const [label,n] of rows){
        draw(label,40,y,10);
        const text=fmt(n);draw(text,555-normal.widthOfTextAtSize(text,10),y,10);
        page.drawLine({start:{x:40,y:y-8},end:{x:555,y:y-8},thickness:.4,color:rgb(.84,.86,.9)});y-=25;
      }
      draw('Assumptions: 12% EPF, equal employer contribution, regular gross used for PT.',40,265,9);
      draw('Variable pay assumed fully paid and taxable. Actual pay and PT timing may vary.',40,249,9);
      draw('Current-rate annualization, not a month-by-month FY 2026-27 calculation.',40,233,9);
      draw('PF wage definition, exemptions, local PT rules and other deductions require HR review.',40,217,9);
      draw('No ESI, LWF, other income or individual tax declarations included.',40,201,9);
      draw('Sources: EPFO wage ceiling update (17 Sep 2026); Zoho PT guide (1 Sep 2025)',40,171,9);
      draw('with subsequent state amendments. Verify before payroll or offer issuance.',40,155,9);
      draw('orbitboard.in | Generated locally; share only with the intended recipient.',40,65,9);
      const blob=new Blob([await doc.save()],{type:'application/pdf'});
      pending.current={blob,signature};
      if(!downloadBlob(blob,'orbitboard-ctc-to-inhand.pdf','ctc-to-inhand')){pending.current=null;setMessage('PDF preview unavailable. Please retry.');}
    }catch{pending.current=null;setMessage('Could not generate PDF. Please retry.');}finally{setBusy(false);}
  };
  const share=async()=>{
    if(authorized?.signature!==signature)return;
    const file=new File([authorized.blob],'orbitboard-ctc-to-inhand.pdf',{type:'application/pdf'});
    try{
      if(navigator.share&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'Salary & Take-Home Estimate'});setMessage('PDF passed to your device share menu.');}
      else setMessage('Attach the downloaded PDF in your preferred email or messaging app. No file is uploaded by OrbitBoard.');
    }catch(e){if(e?.name!=='AbortError')setMessage('Could not share directly. Attach the downloaded PDF manually.');}
  };
  const manualRequired=MANUAL_PT_STATES.has(state);
  const selectClass='orbit-control mt-1 w-full rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900';
  return <div className="grid lg:grid-cols-12 gap-6">
    <div className="lg:col-span-7 space-y-4">
      <h3 className="font-semibold">Salary and deduction inputs</h3>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Annual CTC (₹)" value={ctc} onChange={setCtc}/>
        <Field label="Basic salary as % of CTC" value={basicPct} onChange={setBasicPct}/>
        <Field label="Annual variable pay included (₹)" value={variable} onChange={setVariable}/>
        <Field label="Annual gratuity included (₹)" value={gratuity} onChange={setGratuity}/>
      </div>
      <label className="block text-sm font-medium">EPF contribution method<select className={selectClass} value={pfMode} onChange={e=>setPfMode(e.target.value)}><option value="capped">12% up to ₹25,000 wage (max ₹3,000/month)</option><option value="full">12% of full PF wage</option><option value="none">No EPF (only if legally eligible)</option><option value="legacy">Previous ceiling ₹15,000 (comparison only)</option></select></label>
      <Field label="Actual monthly PF wages (₹, optional)" value={pfWages} onChange={setPfWages} placeholder="Defaults to estimated basic pay"/>
      <p className="text-xs text-stone-600 dark:text-stone-300">Use statutory PF wages confirmed by payroll. Basic pay alone may not be the legal wage base. Revised ceiling effective 17 September 2026; this estimate annualizes the selected method.</p>
      <label className="block text-sm font-medium">Tax regime<select className={selectClass} value={regime} onChange={e=>setRegime(e.target.value)}><option value="new">New regime</option><option value="old">Old regime</option></select></label>
      <label className="block text-sm font-medium">Professional tax — state / union territory of work<select className={selectClass} value={state} onChange={e=>{setState(e.target.value);setManualPt('');}}>{PT_STATES.map(s=><option key={s}>{s}</option>)}<option value="none">Other / manual</option></select></label>
      <Field label={manualRequired?'Confirmed annual professional tax (₹, required)':'Override annual professional tax (₹, optional)'} value={manualPt} onChange={setManualPt} placeholder={manualRequired?'Enter 0–2500 after checking applicable rules':'Leave blank to use estimated state slab'}/>
      <p className="text-xs text-stone-600 dark:text-stone-300">{manualRequired?'Local-body, exemption or eligibility rules require a confirmed amount; we do not silently assume zero.':'Auto estimate uses constant regular gross pay; override for exemptions or different payroll amounts.'} <a className="underline" href={PT_SOURCE} target="_blank" rel="noreferrer">State PT reference</a> · <a className="underline" href={EPF_SOURCE} target="_blank" rel="noreferrer">EPF update</a></p>
    </div>
    <div className="lg:col-span-5 space-y-3 min-w-0">
      <h3 className="font-semibold">Take-home summary</h3>
      {result?<>
        <Result label="Regular monthly take-home (average)" value={'₹ '+money(result.monthlyTakeHome)} highlight/>
        <Result label="Annual take-home (including variable pay)" value={'₹ '+money(result.annualTakeHome)} highlight/>
        {rows.slice(0,10).map(([label,value])=><Result key={label} label={label+' (annual)'} value={'₹ '+money(value)}/>)}
        <Result label="Monthly employee EPF" value={'₹ '+money(result.monthlyPf)}/>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={pdf} className="min-h-11 rounded-xl bg-accent-600 text-white font-semibold px-4 disabled:opacity-50">{busy?'Preparing PDF…':'Preview & download PDF'}</button>
          <button type="button" disabled={authorized?.signature!==signature||busy} onClick={share} className="min-h-11 rounded-xl border border-[var(--orbit-border)] font-semibold px-4 disabled:opacity-50">Share PDF</button>
        </div>
        <p className="text-xs text-stone-600 dark:text-stone-300">PDF download: one credit (₹0.25). Share the same authorized PDF after download at no extra charge. No public salary link.</p>
      </>:<p role="status" className="rounded-xl border border-[var(--orbit-border)] p-4 text-sm">{manualRequired&&annualProfessionalTax(state,0,manualPt)===null?'Enter confirmed annual professional tax (0–2500).':'Check salary components, PF wages and professional tax inputs.'}</p>}
      <p role="status" className="text-sm">{message}</p>
      <p className="text-xs text-stone-600 dark:text-stone-300">Current-rate annualized estimate using Tax Year 2026-27 ordinary salary tax. Not a month-by-month payroll ledger; variable pay assumed paid in full. Excludes ESI, LWF, other income and individual declarations. Verify before issuing salary offers.</p>
    </div>
  </div>;
}

export function SalaryHike() {
  const init = () => getToolParams('salary-hike');
  const [old, setOld] = useState(() => init().current);
  const [next, setNext] = useState(() => init().revised);
  const o = num(old), n = num(next), h = o ? ((n - o) / o) * 100 : 0;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const sp = new URLSearchParams(window.location.search);
      sp.set('current', old);
      sp.set('revised', next);
      window.history.replaceState(null, '', `${window.location.pathname}?${sp.toString()}`);
    } catch { /* ignore */ }
  }, [old, next]);

  return (
    <div className="grid lg:grid-cols-12 gap-6 sm:gap-8">
      <div className="lg:col-span-7 space-y-4">
        <Field label="Current annual salary (₹)" value={old} onChange={setOld} />
        <Field label="New annual salary (₹)" value={next} onChange={setNext} />
      </div>
      <div className="lg:col-span-5 space-y-3 lg:sticky lg:top-20 h-fit">
        <Result label="Percentage Hike" value={`${h.toFixed(2)}%`} highlight />
        <Result label="Absolute Increase" value={`₹ ${money(n - o)} / year`} />
        <Result label="Monthly Increase" value={`₹ ${money((n - o) / 12)} / month`} />
        <CopyResultLink slug="salary-hike" params={{ current: old, revised: next }} />
      </div>
    </div>
  );
}

export function Offer() {
  const [a, setA] = useState('1000000');
  const [b, setB] = useState('1300000');
  const [basicPct, setBasicPct] = useState('40');
  const [variableA, setVariableA] = useState('0');
  const [variableB, setVariableB] = useState('0');
  const [regime, setRegime] = useState('new');

  const calculateTakeHome = (ctc, variable) => {
    const annual = num(ctc), basic = annual * num(basicPct) / 100, monthlyBasic = basic / 12;
    const employeePf = Math.min(monthlyBasic, 15000) * .12 * 12;
    const employerPf = employeePf, fixedGross = Math.max(0, annual - employerPf - num(variable));
    const standardDeduction = regime === 'new' ? 75000 : 50000;
    const taxable = Math.max(0, fixedGross - standardDeduction);
    const tax = regime === 'new' ? calculateNewTax(taxable) : calculateOldTax(taxable);
    const pt = fixedGross / 12 >= 25000 ? 2500 : 0;
    const annualTakeHome = Math.max(0, fixedGross - employeePf - tax - pt);
    return { annualTakeHome, monthlyTakeHome: annualTakeHome / 12 };
  };

  const first = calculateTakeHome(a, variableA), second = calculateTakeHome(b, variableB);
  const ctcDiff = num(b) - num(a), takeHomeDiff = second.annualTakeHome - first.annualTakeHome;

  return (
    <div className="grid lg:grid-cols-12 gap-6 sm:gap-8">
      <div className="lg:col-span-7 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 space-y-3">
            <p className="text-sm font-bold text-stone-900 dark:text-stone-100">Offer A</p>
            <Field label="Annual CTC (₹)" value={a} onChange={setA} />
            <Field label="Variable pay (₹)" value={variableA} onChange={setVariableA} />
          </div>
          <div className="rounded-2xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 space-y-3">
            <p className="text-sm font-bold text-stone-900 dark:text-stone-100">Offer B</p>
            <Field label="Annual CTC (₹)" value={b} onChange={setB} />
            <Field label="Variable pay (₹)" value={variableB} onChange={setVariableB} />
          </div>
        </div>
        <Field label="Basic salary as % of CTC" value={basicPct} onChange={setBasicPct} />
        <label className="block">
          <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">Tax regime</span>
          <select value={regime} onChange={e => setRegime(e.target.value)} className="mt-1.5 w-full rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 px-4 py-3 text-base text-stone-900 dark:text-stone-100 outline-none focus:border-accent-500 min-h-[44px]">
            <option value="new">New regime</option>
            <option value="old">Old regime</option>
          </select>
        </label>
      </div>

      <div className="lg:col-span-5 space-y-3 lg:sticky lg:top-20 h-fit">
        <Result label="Offer A monthly take-home" value={`₹ ${money(first.monthlyTakeHome)}`} highlight />
        <Result label="Offer B monthly take-home" value={`₹ ${money(second.monthlyTakeHome)}`} highlight />
        <Result label="CTC difference" value={`₹ ${money(ctcDiff)} / year`} />
        <Result label="Take-home difference / month" value={`₹ ${money(takeHomeDiff / 12)}`} highlight />
      </div>
    </div>
  );
}

export function Notice() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [days, setDays] = useState('60');
  const d = new Date(date);
  const valid = !Number.isNaN(d.getTime());
  if (valid) d.setDate(d.getDate() + num(days));

  return (
    <div className="grid lg:grid-cols-12 gap-6 sm:gap-8">
      <div className="lg:col-span-7 space-y-4">
        <Field label="Resignation date" value={date} onChange={setDate} type="date" />
        <Field label="Notice period (days)" value={days} onChange={setDays} />
      </div>
      <div className="lg:col-span-5 lg:sticky lg:top-20 h-fit space-y-3">
        {valid ? (
          <Result label="Calculated last working date" value={d.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })} highlight />
        ) : (
          <p className="text-sm text-red-400">Enter a valid resignation date.</p>
        )}
      </div>
    </div>
  );
}

export function Experience() {
  const [from, setFrom] = useState('2012-01-01');
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const result = elapsedExperience(from, to);

  return (
    <div className="grid lg:grid-cols-12 gap-6 sm:gap-8">
      <div className="lg:col-span-7 space-y-4">
        <Field label="Start date" value={from} onChange={setFrom} type="date" />
        <Field label="End date" value={to} onChange={setTo} type="date" />
      </div>
      <div className="lg:col-span-5 lg:sticky lg:top-20 h-fit space-y-3">
        {result ? (
          <><Result label="Total Experience" value={`${result.years} years ${result.months} months ${result.days} days`} highlight /><Result label="Total elapsed days" value={String(result.totalDays)} /></>
        ) : (
          <p className="text-sm text-red-400">Choose an end date on or after the start date.</p>
        )}
      </div>
    </div>
  );
}
