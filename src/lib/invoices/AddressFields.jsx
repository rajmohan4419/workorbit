import {useEffect,useId,useState} from 'react';
import geo from 'countrycitystatejson/countries';
import {GST_STATE_CODES} from './gstIdentity.js';
const aliases={'Andaman and Nicobar Islands':'Andaman & Nicobar Islands','Jammu and Kashmir':'Jammu & Kashmir','Pondicherry':'Puducherry','Dadra and Nagar Haveli':'Dadra and Nagar Haveli and Daman and Diu'};
function AddressChoice({label,value,options,onChange,allowCustom=false,disabled=false,placeholder}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState('');
 const listId=useId();
 const filtered=[...new Set(options)].filter(n=>n.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>a.localeCompare(b));
 return <div className="relative text-xs" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false);}} onKeyDown={e=>{if(e.key==='Escape'){setOpen(false);}}}>
 <label className="block" htmlFor={listId+'-input'}>{label}</label>
 <input id={listId+'-input'} aria-label={label} role="combobox" aria-autocomplete="list" aria-expanded={open&&!disabled} aria-controls={listId} autoComplete="off" className="orbit-control w-full" disabled={disabled} placeholder={placeholder} value={open?query:value||''} onFocus={()=>{setQuery(value||'');setOpen(true);}} onClick={()=>{if(!open){setQuery(value||'');setOpen(true);}}} onChange={e=>{setQuery(e.target.value);setOpen(true);if(allowCustom)onChange(e.target.value);}} onKeyDown={e=>{if(e.key==='ArrowDown'&&open){e.preventDefault();document.getElementById(listId)?.querySelector('button')?.focus();}if(e.key==='Enter'&&open&&filtered.length===1){e.preventDefault();onChange(filtered[0]);setOpen(false);}}}/>
 {open&&!disabled&&<div id={listId} role="listbox" aria-label={label+' options'} className="mt-1 max-h-48 overflow-y-auto rounded-md border border-gray-300 bg-white text-gray-900 shadow-sm dark:bg-gray-900 dark:text-white" style={{maxHeight:192,overflowY:'auto'}}>
 {filtered.map(n=><button type="button" role="option" aria-selected={n===value} key={n} className="block w-full px-3 py-2 text-left hover:bg-violet-100 dark:hover:bg-violet-900" onClick={()=>{onChange(n);setOpen(false);}} onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();e.currentTarget.nextElementSibling?.focus();}if(e.key==='ArrowUp'){e.preventDefault();if(e.currentTarget.previousElementSibling)e.currentTarget.previousElementSibling.focus();else document.getElementById(listId+'-input')?.focus();}}}>{n}</button>)}
 {!filtered.length&&<p className="px-3 py-2">{allowCustom?'No matching suggestions. Manual entry is supported.':'No matching states.'}</p>}
 </div>}
 </div>;
}
export function AddressFields({title,value,onChange,foreign=false,seller=false}){
 const id=useId(),[cityResult,setCities]=useState({key:'',rows:[]});const countries=geo.getCountries().map(c=>({...c,isoCode:c.shortName}));
 const country=value.country||'IN';
 const sourceStates=geo.getStatesByShort(country)||[];
 const states=country==='IN'?Object.keys(GST_STATE_CODES).filter(n=>!['Daman & Diu','Dadra & Nagar Haveli'].includes(n)).map(name=>({name})):sourceStates.map(name=>({name}));
 const selected=sourceStates.find(name=>name===value.state)||(sourceStates.find(name=>(aliases[name]||name)===value.state));
 const stateIso=selected,cityKey=country+':'+(stateIso||'');
 const cities=cityResult.key===cityKey?cityResult.rows:[];
 useEffect(()=>{let live=true;if(stateIso)import('countrycitystatejson/client').then(async({default:data})=>{const rows=await data.getCities(country,stateIso);if(live)setCities({key:country+':'+stateIso,rows:rows||[]});}).catch(()=>{if(live)setCities({key:country+':'+stateIso,rows:[]});});return()=>{live=false;};},[country,stateIso]);
 const field=(key,label,type='text')=><label className="block text-xs">{title} {label}<input aria-label={`${title} ${label}`} className="orbit-control w-full" type={type} value={value[key]||''} onChange={e=>onChange({...value,[key]:key==='gstin'?e.target.value.toUpperCase():e.target.value})}/></label>;
 return <fieldset className="invoice-address"><legend>{title}</legend>
 {field(seller?'companyName':'name',seller?'Business name':'Name')}
 {field('address','Address line 1')}{field('address2','Address line 2 (optional)')}
 {foreign?<label className="block text-xs">{title} Country<input aria-label={`${title} Country`} list={`${id}-countries`} className="orbit-control w-full" value={value.countryName||''} onChange={e=>{const c=countries.find(c=>c.name.toLowerCase()===e.target.value.toLowerCase());onChange({...value,countryName:e.target.value,country:c?.isoCode||'',state:'',city:'',pin:''});}}/><datalist id={`${id}-countries`}>{countries.filter(c=>c.isoCode!=='IN').map(c=><option key={c.isoCode} value={c.name}/>)}</datalist></label>:<p className="text-xs">Country: India</p>}
 <AddressChoice label={title+' State / province'} value={value.state} options={states.map(s=>aliases[s.name]||s.name)} allowCustom={foreign} placeholder="Select state / province" onChange={state=>{if(state!==value.state)onChange({...value,state,city:'',pin:''});}}/>
 <AddressChoice key={cityKey} label={title+' City'} value={value.city} options={cities} allowCustom disabled={!value.state} placeholder={value.state?'Search or enter city':'Select state first'} onChange={city=>onChange({...value,city})}/>
 {value.state&&cityResult.key===cityKey&&!cities.length&&<p className="text-xs">City suggestions may be unavailable for this locality; manual entry is supported.</p>}
 {field('pin',foreign?'Postal code':'PIN')}{field('phone','Phone','tel')}{field('email','Email','email')}
 {foreign?field('taxId','Tax ID / VAT'):field('gstin','GSTIN')}
 </fieldset>;
}
