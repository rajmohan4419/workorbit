import { useState } from 'react';
import { Field, Result, SelectField } from '../../components/tools/ToolFields';
import { AREA_UNITS, convertArea } from '../../engines/area';
import { ExportActions } from '../developer/DeveloperTools';

export function AreaConverter() {
  const [value,setValue]=useState('1'), [from,setFrom]=useState('acre'), [to,setTo]=useState('gunta');
  const [bigha,setBigha]=useState(''), [biswa,setBiswa]=useState('');
  const local = [from,to].some(u=>u==='bigha'||u==='biswa');
  const needsBiswa = [from,to].includes('biswa');
  const result=convertArea(value,from,to,bigha,biswa);
  const fmt=n=>n.toLocaleString('en-IN',{maximumFractionDigits:8});
  const summary=result===null?'':value+' '+AREA_UNITS[from].label+' = '+fmt(result)+' '+AREA_UNITS[to].label;
  const options=Object.entries(AREA_UNITS).map(([key,u])=><option key={key} value={key}>{u.label}</option>);
  return <div className="grid lg:grid-cols-12 gap-6">
    <div className="lg:col-span-7 space-y-4">
      <Field label="Area" value={value} onChange={setValue}/>
      <div className="grid sm:grid-cols-2 gap-3"><SelectField label="From" value={from} onChange={setFrom}>{options}</SelectField><SelectField label="To" value={to} onChange={setTo}>{options}</SelectField></div>
      <button type="button" onClick={()=>{setFrom(to);setTo(from);}} className="rounded-xl border border-[var(--orbit-border)] px-4 py-2 min-h-11 text-sm font-semibold">Swap units</button>
      {local&&<section className="rounded-xl border border-[var(--orbit-border)] p-4 space-y-3">
        <h3 className="font-semibold">Local land measurement</h3>
        <p className="text-xs text-stone-500">Bigha and Biswa vary across regions and even districts. Enter the local conversion from your land records; no universal value is assumed.</p>
        <Field label="Square feet in one local Bigha" value={bigha} onChange={setBigha} placeholder="Enter local definition"/>
        {needsBiswa&&<Field label="Biswa in one local Bigha" value={biswa} onChange={setBiswa}/>}
      </section>}
      <p className="text-xs text-stone-500">Traditional unit conventions can vary. Confirm local land-record definitions before property transactions.</p>
    </div>
    <div className="lg:col-span-5 space-y-4">
      <Result label="Converted area" value={summary||'Enter a valid area and local unit definition if required.'} highlight/>
      {result!==null&&<><section className="space-y-2"><h3 className="font-semibold text-sm">Equivalent measurements</h3>{['acre','gunta','sqft','sqm','sqyd','cent','hectare'].filter(u=>u!==to).map(u=><Result key={u} label={AREA_UNITS[u].label} value={fmt(convertArea(value,from,u,bigha,biswa))}/>)}</section><ExportActions content={summary+(local?'\nLocal Bigha: '+bigha+' ft²'+(needsBiswa?'\nBiswa per Bigha: '+biswa:''):'')} filename="orbitboard-area-converter.txt"/></>}
    </div>
  </div>;
}
