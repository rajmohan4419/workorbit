import {InvoiceAmounts, InvoiceLineAmounts} from './InvoiceAmounts.jsx';
import {InvoiceGstRate} from './InvoiceGstRate.jsx';
import {useEffect,useRef,useState} from 'react';
import {supabase} from '../../lib/supabase.js';
import {DownloadAccountForm} from '../../components/monetization/DownloadAccountForm.jsx';
import {ClassificationInput,GstRateReference} from '../../components/gst/GstReference.jsx';
import {GST_STATE_CODES,validateGstin} from '../../lib/invoices/gstIdentity.js';
import {UTGST_STATES,newInvoice,TEMPLATES,CURRENCIES,validateModel,RULES,invoiceTotals} from '../../lib/invoices/model.js';
import {sampleInvoice} from '../../lib/invoices/sample.js';
import {AddressFields} from '../../lib/invoices/AddressFields.jsx';
import {invoiceRequest} from '../../lib/invoices/client.js';
import {generateInvoicePDF} from './gstInvoicePdf.js';
import {directDownloadBlob} from '../../lib/toolFormat.js';
import {InvoiceLivePreview} from './InvoiceLivePreview.jsx';
import './InvoiceWorkspace.css';
function invoiceTaxColumns(invoice) {
  if (invoice.type === 'export' || invoice.seller.state !== invoice.meta.placeOfSupply) {
    return [['igst','IGST']];
  }
  return [['cgst','CGST'],['sgst',UTGST_STATES.has(invoice.seller.state) ? 'UTGST' : 'SGST']];
}

const KEY='orbitboard:invoice-draft-v2';
const sampleTotal=t=>{const sample=sampleInvoice(['commercial','shipping'].includes(t.id)?'export':'b2b');return `${sample.currency} ${invoiceTotals(sample).total.toLocaleString('en-IN',{minimumFractionDigits:2})}`;};
// Suggest only the ordinary same-address domestic goods case; exceptions require explicit selection.
function suggestedPlace(i){
 if(i.type==='export')return 'Outside India';
 if(i.shipping.sameAsBilling===false || !i.items.length || i.items.some(item=>item.kind!=='goods'))return '';
 return Object.hasOwn(GST_STATE_CODES,i.buyer.state)?i.buyer.state:'';
}
function syncPlace(i,previous){
 const gstin=String(i.seller.gstin||'').trim().toUpperCase();
 i={...i,seller:{...i.seller,pan:validateGstin(gstin)?'':gstin.slice(2,12)}};
 const changedType=previous&&previous.type!==i.type;
 const override=!changedType&&(i.meta.placeOfSupplyOverride??Boolean(i.meta.placeOfSupply&&i.meta.placeOfSupply!==suggestedPlace(previous||i)));
 const place=override?i.meta.placeOfSupply:suggestedPlace(i);
 return {...i,meta:{...i.meta,placeOfSupply:place,placeOfSupplyOverride:override,complianceReviewed:previous&&(previous.meta.placeOfSupply!==place||previous.type!==i.type||previous.buyer.state!==i.buyer.state||previous.seller.state!==i.seller.state||previous.shipping.sameAsBilling!==i.shipping.sameAsBilling||previous.shipping.address?.state!==i.shipping.address?.state||previous.items.map(x=>x.kind).join(',')!==i.items.map(x=>x.kind).join(','))?false:i.meta.complianceReviewed}};
}
function initial(){try{const d=JSON.parse(localStorage.getItem(KEY));if(d?.invoice?.schemaVersion===2&&d.invoice.seller&&d.invoice.buyer&&d.invoice.meta&&d.invoice.export&&d.invoice.shipping&&Array.isArray(d.invoice.items))return {...d,invoice:syncPlace(d.invoice)};}catch{/* local draft is optional */}const invoice=newInvoice();try{const saved=JSON.parse(localStorage.getItem('orbitboard:gst-seller'));if(saved)invoice.seller={...invoice.seller,...saved,country:'IN',countryName:'India'};}catch{/* legacy seller is optional */}return {requestId:crypto.randomUUID(),invoice:syncPlace(invoice)};}
function errorTarget(error){
 const e=error.toLowerCase(),line=/^line (\d+)/i.exec(error);
 if(line){const prefix='Line '+line[1]+' ';const field=/hsn|sac/.test(e)?'HSN / SAC':/description/.test(e)?'description':/quantity|\bqty\b/.test(e)?'quantity':/gstrate/.test(e)?'gstRate':/cessrate/.test(e)?'cessRate':/discount/.test(e)?'discount':/unit/.test(e)?'unit':/rate/.test(e)?'rate':'kind';return {label:prefix+field,section:'invoice-items'};}
 if(/preceding.financial.year turnover/.test(e))return {label:'Preceding financial year turnover',section:'invoice-seller'};
 if(/maximum aggregate turnover/.test(e))return {label:'Maximum aggregate turnover in any financial year since 2017–18',section:'invoice-seller'};
 if(/gst.registered seller|seller gstin/.test(e))return {label:'Seller GSTIN',section:'invoice-seller'};
 if(/buyer.*gstin|gst.registered buyer/.test(e))return {label:'Buyer GSTIN',section:'invoice-buyer'};
 if(/place of supply/.test(e)&&!/review gst classification/.test(e))return {label:'Explicit place of supply (Indian state/UT or Outside India)',section:'invoice-tax-details'};
 const party=/^(seller|recipient|buyer|delivery|importer) (.*)/i.exec(error);
 if(party){const role=party[1].toLowerCase(),title=role==='seller'?'Seller':role==='delivery'?'Ship to':role==='importer'?'Importer':'Buyer',rest=party[2].toLowerCase();const field=/business name/.test(rest)?'Business name':/name|recipient/.test(rest)?'Name':/address line 1/.test(rest)?'Address line 1':/city/.test(rest)?'City':/state/.test(rest)?'State / province':/pin|postal/.test(rest)?'PIN':/email/.test(rest)?'Email':/country/.test(rest)?'Country':null;return {label:field?title+' '+field:null,section:role==='seller'?'invoice-seller':role==='delivery'?'invoice-shipping':role==='importer'?'invoice-export':'invoice-buyer'};}
 if(/invoice number/.test(e))return {label:'Invoice number',section:'invoice-particulars'};
 if(/due date/.test(e))return {label:'Due date (optional)',section:'invoice-particulars'};
 if(/invoice date/.test(e)&&!/lut/.test(e))return {label:'Invoice date',section:'invoice-particulars'};
 if(/signatory|signature|electronic issuance/.test(e))return {label:/signatory/.test(e)?'Authorised signatory':/upload/.test(e)?'Signature image':null,section:'invoice-signature'};
 if(/payments received/.test(e))return {label:'Payments received',section:'invoice-payment'};
 if(/irn|e.invoice|reverse.charge|dynamic qr|review gst classification/.test(e))return {label:/exemption/.test(e)?'Reviewed statutory e-invoice exemption':/reverse.charge/.test(e)?'Reverse charge':/dynamic qr/.test(e)?'B2C statutory dynamic QR applicability':/review gst classification/.test(e)?null:'E-invoice / IRN applicability',section:'invoice-compliance'};
 if(/export|lut|iec|reporting rate|rate source|time.of.supply|rule 34/.test(e))return {section:'invoice-export'};
 return {section:'invoice-review-summary'};
}
export function InvoiceWorkspace(){
 const [draft,setDraft]=useState(initial),invoice=draft.invoice,[session,setSession]=useState(null),[account,setAccount]=useState(null),[signIn,setSignIn]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[preview,setPreview]=useState(''),[finalized,setFinalized]=useState(null),[query,setQuery]=useState(''),[profiles,setProfiles]=useState([]),[classification,setClassification]=useState(null);
 const [designOpen,setDesignOpen]=useState(false),[reviewed,setReviewed]=useState(false),[mobileView,setMobileView]=useState('edit'),[accountError,setAccountError]=useState('');
 const pdfDialog=useRef(null),rateDialog=useRef(null);
 useEffect(()=>{if(!classification)return;const dialog=rateDialog.current;if(!dialog)return;dialog.showModal();return()=>{if(dialog.open)dialog.close();};},[classification]);
 const lock=useRef(false),editedTemplate=useRef(false),identity=useRef(null);
 const update=next=>{if(finalized){setMessage('Finalized particulars are immutable. Choose New invoice to edit a new draft.');return;}setDraft(d=>({...d,invoice:syncPlace(typeof next==='function'?next(d.invoice):next,d.invoice)}));};
 useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify(draft));}catch{/* quota does not affect finalization */}},[draft]);
 useEffect(()=>{
  if(!preview)return;
  const previous=document.activeElement;
  const dialog=pdfDialog.current;
  dialog?.querySelector('button')?.focus();
  const keyboard=event=>{
   if(event.key==='Escape'){setPreview('');return;}
   if(event.key==='Tab'){
    const nodes=[...dialog.querySelectorAll('button, iframe, a[href], input, select, textarea')];
    const first=nodes[0],last=nodes[nodes.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
   }
  };
  document.addEventListener('keydown',keyboard);
  return()=>{document.removeEventListener('keydown',keyboard);previous?.focus();};
 },[preview]);
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);
 async function refresh(){const owner=identity.current;const data=await invoiceRequest();if(identity.current===owner){setAccount(data);setAccountError('');};return data;}
 useEffect(()=>{
  if(!supabase?.auth)return;
  const apply=s=>{const id=s?.user?.id||null;if(identity.current!==id){identity.current=id;setAccount(null);setProfiles([]);setFinalized(null);}setSession(s);if(s)queueMicrotask(()=>{refresh().then(data=>{if(identity.current!==id)return;if(!editedTemplate.current){const p=data.preferences?.find(p=>p.invoice_type===invoice.type);if(p)setDraft(d=>({...d,invoice:{...d.invoice,template:p.template}}));}}).catch(()=>setAccountError('Saved invoices are temporarily unavailable. You can continue editing and previewing this local draft.'));supabase.from('business_profiles').select('id,name,gstin,address,state_code,upi_id').then(({data})=>{if(identity.current===id)setProfiles(data||[]);});});};
  supabase.auth.getSession().then(({data})=>apply(data?.session));const {data}=supabase.auth.onAuthStateChange((_event,s)=>apply(s));return()=>data?.subscription?.unsubscribe();
  // Draft state intentionally survives authentication changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 const set=(section,key,value)=>update(i=>({...i,[section]:{...i[section],[key]:value}}));
 let validation;try{validation=validateModel(invoice);}catch{validation={errors:['Restore or start a valid invoice draft.']};}
 const validationRoot=useRef(null);
 const errorSignature=reviewed?JSON.stringify(validation.errors):'[]';
 useEffect(()=>{
  const root=validationRoot.current;if(!root)return;
  const fields=Array.from(root.querySelectorAll('[aria-label]'));
  const marked=[];
  for(const error of JSON.parse(errorSignature)){
   const target=errorTarget(error);
   const field=fields.find(node=>node.getAttribute('aria-label')===target.label);
   const section=target.section&&document.getElementById(target.section);
   if(field){field.setAttribute('aria-invalid','true');field.classList.add('invoice-invalid-field');marked.push(field);}
   if(section){section.classList.add('invoice-invalid-section');marked.push(section);}
  }
  return()=>{for(const node of marked){node.classList.remove('invoice-invalid-field','invoice-invalid-section');node.removeAttribute('aria-invalid');}};
 },[errorSignature]);
 function goToError(error){
  setMobileView('edit');
  requestAnimationFrame(()=>{
   const target=errorTarget(error),root=validationRoot.current;
   const field=Array.from(root?.querySelectorAll('[aria-label]')||[]).find(node=>node.getAttribute('aria-label')===target.label);
   const section=document.getElementById(target.section)||document.getElementById('invoice-review-summary'),node=field||section;
   if(!node)return;
   for(let parent=node;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
   node.scrollIntoView?.({block:'center',behavior:'smooth'});
   if(field)field.focus({preventScroll:true});else{node.setAttribute('tabindex','-1');node.focus({preventScroll:true});}
  });
 }
 const input=(section,key,label,type='text')=><label className="block text-xs">{label}<input aria-label={label} type={type} className="orbit-control w-full" value={invoice[section]?.[key]||''} onChange={e=>set(section,key,e.target.value)}/></label>;
 const check=(section,key,label)=><label className="invoice-check"><input type="checkbox" checked={Boolean(invoice[section]?.[key])} onChange={e=>set(section,key,e.target.checked)}/>{label}</label>;
 const select=(section,key,label,choices)=><label className="block text-xs">{label}<select aria-label={label} className="orbit-control w-full" value={invoice[section]?.[key]||''} onChange={e=>set(section,key,e.target.value)}><option value="">Choose…</option>{choices.map(([value,text])=><option key={value} value={value}>{text}</option>)}</select></label>;
 async function run(action){if(lock.current)return;lock.current=true;setBusy(true);setMessage('');try{await action();}catch(e){setMessage(e.message||'This action could not complete. Please retry.');}finally{lock.current=false;setBusy(false);}}
 async function showPreview(data=invoice){const blob=await generateInvoicePDF(data,{draft:!finalized});setPreview(URL.createObjectURL(blob));}
 function changeType(type){const pref=account?.preferences?.find(p=>p.invoice_type===type);update(i=>({...i,type,template:pref?.template||i.template,buyer:{...i.buyer,...(type==='export'?{}:{country:'IN',countryName:'India'})},shipping:{...i.shipping,address:{...i.shipping.address,...(type==='export'?{}:{country:'IN',countryName:'India'})}},meta:{...i.meta,placeOfSupply:type==='export'?'Outside India':i.meta.placeOfSupply==='Outside India'?'':i.meta.placeOfSupply}}));}
 async function uploadImage(event,key,section){const file=event.target.files?.[0];if(!file)return;if(file.size>250000||!['image/png','image/jpeg'].includes(file.type)){setMessage('Use PNG/JPEG images under 250 KB.');return;}const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});section?set(section,key,data):update(i=>({...i,[key]:data}));}
 const exportGoods=invoice.type==='export'&&invoice.export.kind==='goods';
 const taxes=invoiceTaxColumns(invoice);
 return <div className="invoice-workspace" ref={validationRoot}>
 <header className="invoice-editor-heading"><div><p className="invoice-eyebrow">INVOICING / {finalized?'SAVED INVOICE':'NEW INVOICE'}</p><h1>{finalized?invoice.meta.invoiceNumber:'New invoice'} <span className="invoice-status">{finalized?'Finalized':'Draft'}</span></h1></div><a href="/account">Business settings ↗</a></header>
 <p className="invoice-allowance">Drafts and previews are free. Finalization saves invoice data to your account and includes PDF download. Launch allowance: five lifetime invoices; previously finalized invoices remain available. <a href={RULES.rule46} target="_blank" rel="noreferrer">Rule references</a> · reviewed {RULES.verifiedOn}.</p>
 <div className="invoice-toolbar"><label>Invoice type<select aria-label="Invoice type" className="orbit-control" value={invoice.type} disabled={Boolean(finalized)} onChange={e=>changeType(e.target.value)}><option value="b2b">B2B Tax Invoice</option><option value="b2c">B2C Tax Invoice</option><option value="export">Export Invoice</option></select></label>
 <button disabled={busy} onClick={()=>run(()=>showPreview())}>Preview PDF</button><button onClick={()=>{try{localStorage.setItem(KEY,JSON.stringify(draft));setMessage('Draft saved on this device.');}catch{setMessage('Device storage is full. Keep this tab open to preserve your draft.');}}}>Save draft</button>
 <button disabled={busy||Boolean(finalized)} className="invoice-primary" onClick={()=>{setReviewed(true);if(validation.errors.length){setMessage('');setMobileView('edit');requestAnimationFrame(()=>{const el=document.getElementById('invoice-errors');el?.scrollIntoView?.({block:'center',behavior:'smooth'});el?.focus({preventScroll:true});});return;}if(!session){setSignIn(true);return;}run(async()=>{if(validation.errors.length)throw new Error(validation.errors.join('\n'));const row=await invoiceRequest({action:'finalize',requestId:draft.requestId,invoice});setFinalized(row.id);await refresh();const blob=await invoiceRequest(null,`?id=${row.id}&download=1`);directDownloadBlob(blob,`invoice-${invoice.meta.invoiceNumber}.pdf`);setMessage('Finalized and saved. Re-downloads do not use another invoice credit.');});}}>Finalize and download</button>
 {finalized&&<button disabled={busy} onClick={()=>run(async()=>{const blob=await invoiceRequest(null,`?id=${finalized}&download=1&template=${invoice.template}`);directDownloadBlob(blob,`invoice-${invoice.meta.invoiceNumber}.pdf`);})}>Download finalized invoice</button>}
 <button disabled={busy} onClick={()=>{const fresh=newInvoice();fresh.seller={...invoice.seller};const match=/(\d+)$/.exec(invoice.meta.invoiceNumber);if(match){const next=invoice.meta.invoiceNumber.slice(0,-match[1].length)+String(Number(match[1])+1).padStart(match[1].length,'0');if(next.length<=16)fresh.meta.invoiceNumber=next;}setDraft({requestId:crypto.randomUUID(),invoice:syncPlace(fresh)});setFinalized(null);setPreview('');setReviewed(false);editedTemplate.current=false;setMessage('New local draft. Previous finalized invoices are preserved.');}}>New invoice</button>
 {!session&&<button onClick={()=>setSignIn(v=>!v)}>Sign in</button>}</div>
 {signIn&&!session&&<DownloadAccountForm onSignedIn={()=>setSignIn(false)}/>}
 {message&&<p role="alert" className="invoice-message">{message}</p>}
 {reviewed&&validation.errors.length>0&&<section id="invoice-errors" tabIndex={-1} className="invoice-error-summary" aria-labelledby="invoice-errors-title"><h3 id="invoice-errors-title">Fix {validation.errors.length} issue{validation.errors.length===1?'':'s'} before finalizing</h3><p>Select an issue to jump to the relevant field or section.</p><ul>{validation.errors.map(error=><li key={error}><button type="button" onClick={()=>goToError(error)}>{error}</button></li>)}</ul></section>}
 {account&&<p role="status">{account.tier}: {account.used} finalized in the {account.policy.reset_policy} period{account.policy.finalization_limit===null?' · paid allowance':` / ${account.policy.finalization_limit}`}. Invoice checkout is not active. Contact <a href="mailto:support@orbitboard.in">support@orbitboard.in</a> for availability.</p>}
 <div className="invoice-mobile-tabs"><button onClick={()=>{setDesignOpen(v=>!v);setMobileView('edit');}}>Change design</button><button aria-pressed={mobileView==='edit'} onClick={()=>setMobileView('edit')}>Edit invoice</button><button aria-pressed={mobileView==='preview'} onClick={()=>setMobileView('preview')}>Live preview</button></div>
 <div className={`invoice-editor-layout view-${mobileView}`}><div className="invoice-editor-form">
 {!designOpen&&<div className="sr-only"><h3>Choose a template</h3><button disabled={busy} onClick={()=>{if(!session){setSignIn(true);return;}run(async()=>{await invoiceRequest({action:'preference',type:invoice.type,template:invoice.template});await refresh();setMessage('Default template saved for this account and invoice type.');});}}>Set as default</button></div>}
{designOpen&&<section className="invoice-design-picker"><div className="invoice-section-heading"><h3>Choose a template</h3><button onClick={()=>setDesignOpen(false)}>Done</button></div><p>Templates change presentation only. All include entered mandatory particulars.</p><div className="invoice-templates">{TEMPLATES.map(t=><div key={t.id} className={`invoice-template ${t.id} ${invoice.template===t.id?'selected':''}`}><div className="invoice-mini" aria-hidden="true"><strong>OrbitBoard Demo Supply</strong><span>Invoice: INV-0017</span><span>Date: 2026-11-15</span><div>Sample goods · 3 × 1,250.55 · 5% off</div><b>{sampleTotal(t)}</b></div><button aria-pressed={invoice.template===t.id} onClick={()=>{editedTemplate.current=true;setDraft(d=>({...d,invoice:{...d.invoice,template:t.id}}));}}>{t.name}</button><p>{t.description}</p><button disabled={busy} onClick={()=>run(()=>showPreview({...sampleInvoice(['commercial','shipping'].includes(t.id)?'export':'b2b'),template:t.id}))}>Preview {t.name} sample</button></div>)}</div>
 <button disabled={busy} onClick={()=>{if(!session){setSignIn(true);return;}run(async()=>{await invoiceRequest({action:'preference',type:invoice.type,template:invoice.template});await refresh();setMessage('Default template saved for this account and invoice type.');});}}>Set as default</button></section>}
 <fieldset disabled={Boolean(finalized)||busy} className="invoice-sheet"><legend className="invoice-sr-only">{finalized?'Saved particulars (read only)':'Invoice particulars'}</legend><h3 className="invoice-sr-only">Invoice details</h3>
 <div className="invoice-document-head">
 <h2>{invoice.type==='export'?'Export invoice':'Tax invoice'}</h2>
  <div id="invoice-particulars" className="invoice-grid">{input('meta','invoiceNumber','Invoice number')}{input('meta','invoiceDate','Invoice date','date')}{input('meta','dueDate','Due date (optional)','date')}{input('meta','poReference','Purchase order reference')}</div>
 <div className="invoice-brand">
 <label className="invoice-upload">
 {invoice.seller.logo?<img alt="Business logo preview" src={invoice.seller.logo}/>:<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m3 18 5-5 3 3 5-6 5 5"/></svg>}
 {invoice.seller.logo?'Change business logo':'+ Add business logo'}
 <small>PNG or JPEG · Up to 250 KB</small>
 <input aria-label="Business logo" type="file" className="invoice-sr-only" accept="image/png,image/jpeg" onChange={e=>run(()=>uploadImage(e,'logo','seller'))}/></label>
 {invoice.seller.logo&&<button type="button" onClick={()=>set('seller','logo','')}>Remove logo</button>}
 </div></div>
 <div className="invoice-parties">
 <details open id="invoice-seller" className="invoice-disclosure"><summary><span><small>YOUR BUSINESS</small><strong>{invoice.seller.companyName||'Add your business details'}</strong><span>{[invoice.seller.city,invoice.seller.state].filter(Boolean).join(', ')||'Address, GSTIN and contact details'}</span></span></summary><div className="invoice-disclosure-body"> {profiles.length>0&&<label>Use saved business profile<select aria-label="Use saved business profile" className="orbit-control" onChange={e=>{const p=profiles.find(p=>p.id===e.target.value);if(p)update(i=>({...i,seller:{...i.seller,companyName:p.name,gstin:p.gstin||'',address:p.address||'',upiId:p.upi_id||''}}));}}><option value="">Choose profile…</option>{profiles.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>}

 <AddressFields title="Seller" value={invoice.seller} seller onChange={seller=>update(i=>({...i,seller}))}/>
 <button disabled={busy} onClick={()=>{if(!session){setSignIn(true);return;}run(async()=>{const {error}=await supabase.rpc('create_business_profile',{p_name:invoice.seller.companyName,p_type:'other',p_gstin:invoice.seller.gstin||null,p_state_code:GST_STATE_CODES[invoice.seller.state]||null,p_address:invoice.seller.address||null,p_upi_id:invoice.seller.upiId||null});if(error)throw new Error('Business profile could not be saved. Check the account configuration.');setMessage('Business profile saved with name, GSTIN, address, state code and UPI. Other invoice details remain in this draft.');});}}>Save seller as business profile</button>
 <details className="seller-tax"><summary>PAN, IEC &amp; turnover</summary>
 <div className="invoice-grid"><label className="block text-xs">Seller PAN<input aria-label="Seller PAN" className="orbit-control w-full" value={invoice.seller.pan||''} readOnly placeholder="Derived from valid GSTIN"/><small>Automatically extracted from Seller GSTIN.</small></label>{input('seller','iec','Seller IEC')}{select('seller','turnoverBand','Preceding financial year turnover',[['upto5cr','Up to ₹5 crore'],['over5cr','Above ₹5 crore']])}{select('seller','einvoiceHistory','Maximum aggregate turnover in any financial year since 2017–18',[['upto5cr','Not above ₹5 crore'],['over5cr','Above ₹5 crore']])}</div>
 </details>
</div></details>
 <details open id="invoice-buyer" className="invoice-disclosure invoice-customer"><summary><span><small>CUSTOMER</small><strong>{invoice.buyer.name||'Add customer'}</strong><span>{invoice.buyer.city||'Billing address and GSTIN'}</span></span></summary><div className="invoice-disclosure-body"><AddressFields title="Buyer" value={invoice.buyer} foreign={invoice.type==='export'} onChange={buyer=>update(i=>({...i,buyer}))}/></div></details>
 </div>
 <details id="invoice-shipping" className="invoice-disclosure"><summary>Shipping & delivery</summary><div className="invoice-disclosure-body">
 <label className="invoice-check"><input type="checkbox" checked={invoice.shipping.sameAsBilling!==false} onChange={e=>set('shipping','sameAsBilling',e.target.checked)}/>Same as billing address</label>
 {invoice.shipping.sameAsBilling===false&&<AddressFields title="Ship to" value={invoice.shipping.address} foreign={invoice.type==='export'} onChange={address=>set('shipping','address',address)}/>}
 {invoice.type==='b2c'&&<><p>Buyer GSTIN prints as “GSTIN: NA”. A registered buyer requires B2B. Recipient/delivery details are required for taxable supplies of ₹50,000 or more, or when requested.</p>{check('meta','recipientRequestsDetails','Recipient requests address particulars')}</>}
 </div></details>
 <details className="invoice-disclosure" id="invoice-tax-details"><summary>Tax details <span className="invoice-edit-label">{invoice.meta.placeOfSupply||'Select place of supply'}</span></summary><div className="invoice-disclosure-body">
 {invoice.type==='export'?<p>Place of supply: Outside India — confirm statutory export eligibility below.</p>:<>
 <p>{invoice.meta.placeOfSupplyOverride?'Manually selected place of supply':suggestedPlace(invoice)?'Suggested from buyer state (ordinary domestic goods, same delivery address)':'Select place of supply after reviewing the applicable rules.'}</p>
 {invoice.meta.placeOfSupply&&<p><strong>{invoice.meta.placeOfSupply}</strong>{invoice.seller.state&&' · '+(invoice.seller.state===invoice.meta.placeOfSupply?'CGST + '+(validation.secondTax||'SGST'):'IGST')}</p>}
 {suggestedPlace(invoice)&&<label className="invoice-check"><input type="checkbox" checked={Boolean(invoice.meta.placeOfSupplyOverride)} onChange={e=>update(i=>({...i,meta:{...i.meta,placeOfSupplyOverride:e.target.checked,complianceReviewed:false}}))}/>Override suggested place of supply</label>}
 {(!suggestedPlace(invoice)||invoice.meta.placeOfSupplyOverride)&&<label className="block text-xs">Place of supply<select aria-label="Explicit place of supply (Indian state/UT or Outside India)" className="orbit-control w-full" value={invoice.meta.placeOfSupply||''} onChange={e=>update(i=>({...i,meta:{...i.meta,placeOfSupply:e.target.value,placeOfSupplyOverride:true,complianceReviewed:false}}))}><option value="">Choose state / UT</option>{Object.keys(GST_STATE_CODES).sort().map(state=><option key={state} value={state}>{state}</option>)}</select></label>}
 <p>Review the applicable IGST rules. Different delivery addresses, services and exceptional transactions require explicit review. Special supplies and SEZ are unsupported.</p>
 </>}
 </div></details>
 {invoice.type==='export'&&<section id="invoice-export"><h3>Export particulars</h3><div className="invoice-grid">{select('export','kind','Export supply',[['goods','Goods'],['services','Services']])}{select('export','treatment','Export tax treatment',[['lut','LUT/bond without IGST'],['igst','Payment of IGST — only where legally eligible']])}<label>Invoice currency<select aria-label="Invoice currency" className="orbit-control" value={invoice.currency} onChange={e=>update(i=>({...i,currency:e.target.value}))}>{Object.keys(CURRENCIES).map(c=><option key={c}>{c}</option>)}</select></label></div>
 {check('export','eligibilityReviewed','I reviewed the statutory export conditions, including actual movement of goods or the service recipient, place of supply, receipt of consideration and establishment conditions. A foreign address is not enough.')}
 {invoice.export.treatment==='lut'?<>{input('export','lutReference','LUT / bond reference')}{input('export','lutDate','LUT / bond date','date')}{check('export','lutReviewed','LUT / bond is valid for this supply and financial year')}</>:<>{input('export','notificationReference','Reviewed notification permitting IGST export')}{check('export','igstEligible','I verified exporter/product eligibility and exclusions for export with IGST payment')}</>}
 {invoice.currency!=='INR'&&<><p>Reporting is separate from invoice currency. Rule 34: use Customs-notified exchange rate for goods, GAAP rate for services, for the time-of-supply date. No live conversion is inferred.</p><div className="invoice-grid">{input('export','inrRate','INR per invoice currency unit')}{input('export','timeOfSupply','Time of supply','date')}{input('export','rateSource','Conversion source / notification')}{check('export','conversionReviewed','I reviewed this conversion basis and time-of-supply date')}</div></>}
 {exportGoods&&<><div className="invoice-grid">{Object.entries({packages:'Packages',grossWeight:'Gross weight with unit',netWeight:'Net weight with unit',origin:'Country of origin',incoterms:'Incoterms and named place',portLoading:'Port of loading',portDischarge:'Port of discharge',transport:'Transport reference',deliveryTerms:'Delivery terms',freight:'Freight reference (charges go in the item table)',insurance:'Insurance reference (charges go in the item table)',iecExemption:'IEC exemption reason, if applicable'}).map(([key,label])=><span key={key}>{input('export',key,label)}</span>)}</div>{check('export','importerDifferent','Importer differs from recipient')}{invoice.export.importerDifferent&&<AddressFields title="Importer" value={invoice.export.importer||{}} foreign onChange={importer=>set('export','importer',importer)}/>}</>}
 </section>}
 <section id="invoice-items" className={taxes.length===1?"invoice-items single-tax":"invoice-items"}><h3>Line items · {invoice.currency}</h3>
 <div className="invoice-columns" aria-hidden="true">
 {['Item','HSN / SAC','GST %','Qty','Rate','Taxable',...taxes.map(t=>t[1]),'Total'].map(label=><span key={label}>{label}</span>)}
 </div><div className="invoice-item-list">{invoice.items.map((item,index)=>{
 const edit=(key,value)=>{if(key==='qty'||key==='rate'){if(value.length>24||!/^\d*(?:\.\d{0,6})?$/.test(value))return;if(value.startsWith('.'))value='0'+value;}setClassification(null);update(i=>({...i,items:i.items.map((v,n)=>n===index?{...v,[key]:value}:v)}));};
 const selectClassification=(entry,fillDescription=false)=>{update(i=>({...i,items:i.items.map(v=>v.id===item.id?{...v,hsn:entry.code,kind:entry.kind,gstRate:'',...(fillDescription?{description:entry.description}:{})}:v)}));setClassification({itemId:item.id,entry});};
 return <div className="invoice-item" key={item.id}><div className="invoice-line-title">
 <strong>Item {index+1}</strong>
 <button type="button" aria-label={`Duplicate line ${index+1}`} onClick={()=>{
   const copy={...item,id:crypto.randomUUID()};
   update(i=>({...i,items:[...i.items.slice(0,index+1),copy,...i.items.slice(index+1)]}));
 }}>Duplicate</button>
 <button disabled={invoice.items.length===1} aria-label={`Remove line ${index+1}`} onClick={()=>update(i=>({...i,items:i.items.filter((_,n)=>n!==index)}))}>Remove</button></div>
 <div className="invoice-item-main">
 <label className="invoice-item-description">Product / service<ClassificationInput label={`Line ${index+1} description`} placeholder="Search product, service or HSN / SAC" value={item.description} onChange={v=>edit('description',v)} onSelect={entry=>selectClassification(entry,true)}/></label>
 <label>HSN / SAC<ClassificationInput label={`Line ${index+1} HSN / SAC`} placeholder="Search" value={item.hsn} onChange={v=>edit('hsn',v)} onSelect={entry=>selectClassification(entry)}/></label>
 <InvoiceGstRate line={index+1} value={item.gstRate} onChange={value=>edit('gstRate',value)}/>
 <label>Qty<input aria-label={`Line ${index+1} quantity`} inputMode="decimal" maxLength={24} value={item.qty} onChange={e=>edit('qty',e.target.value)}/></label>
 <label>Rate<input aria-label={`Line ${index+1} rate`} inputMode="decimal" maxLength={24} value={item.rate} onChange={e=>edit('rate',e.target.value)}/></label>

 <InvoiceLineAmounts line={validation.totals?.lines[index]} taxes={taxes}/>
 </div><div className="invoice-item-actions"><details><summary>Kind, unit, discount & cess</summary><div className="invoice-grid">

 <label>Kind<select aria-label={`Line ${index+1} kind`} value={item.kind} onChange={e=>edit('kind',e.target.value)}>{['goods','services','charge'].map(k=><option key={k}>{k}</option>)}</select></label>
 <label>Unit<input aria-label={`Line ${index+1} unit`} value={item.unit} onChange={e=>edit('unit',e.target.value)}/></label>
 {['discount','cessRate'].map(k=><label key={k}>{k==='discount'?'Discount %':'Cess %'}<input aria-label={`Line ${index+1} ${k}`} inputMode="decimal" value={item[k]} onChange={e=>edit(k,e.target.value)}/></label>)}
 {item.kind==='charge'&&<label className="invoice-check"><input type="checkbox" checked={Boolean(item.taxTreatmentReviewed)} onChange={e=>edit('taxTreatmentReviewed',e.target.checked)}/>Tax treatment reviewed</label>}
 </div></details></div></div>;
 })}</div><button className="invoice-add-item" onClick={()=>update(i=>({...i,items:[...i.items,{...newInvoice().items[0],id:crypto.randomUUID()}]}))}>+ Add line item</button>
 </section>
 <div className="invoice-bottom"><div className="invoice-options">
 {invoice.type!=='export'&&invoice.items.some(item=>item.kind==='goods')&&<details className="invoice-disclosure"><summary>Goods delivery details</summary><div className="invoice-disclosure-body"><div className="invoice-grid">{Object.entries({packages:'Packages',grossWeight:'Gross weight with unit',netWeight:'Net weight with unit',transport:'Transport reference',deliveryTerms:'Delivery terms',origin:'Country of origin'}).map(([key,label])=><span key={key}>{input('shipping',key,label)}</span>)}</div></div></details>}
 <details id="invoice-payment" className="invoice-disclosure"><summary>Payment details & UPI</summary><div className="invoice-disclosure-body">
 <div className="invoice-grid">{input('seller','bankName','Bank name')}{input('seller','accountNo','Account number')}{input('seller','ifsc','IFSC')}{input('seller','upiId','UPI ID')}<label>Payments received<input aria-label="Payments received" className="orbit-control" value={invoice.paid} onChange={e=>update(i=>({...i,paid:e.target.value}))}/></label></div>
 </div></details>
 <details id="invoice-signature" className="invoice-disclosure"><summary>Notes, terms & signature</summary><div className="invoice-disclosure-body">
 <label>Notes / terms<textarea aria-label="Notes / terms" className="orbit-control w-full" value={invoice.notes} onChange={e=>update(i=>({...i,notes:e.target.value}))}/></label>
 <label>Authorised signatory<input aria-label="Authorised signatory" className="orbit-control" value={invoice.signatory} onChange={e=>update(i=>({...i,signatory:e.target.value}))}/></label>
 <label>Signature method<select aria-label="Signature method" className="orbit-control" value={invoice.signatureMode} onChange={e=>update(i=>({...i,signatureMode:e.target.value}))}><option value="electronic">Electronic issue under IT Act exception</option><option value="image">Uploaded authorised signature</option></select></label>
 {invoice.signatureMode==='image'?<label>Signature PNG / JPEG<input aria-label="Signature image" type="file" accept="image/png,image/jpeg" onChange={e=>run(()=>uploadImage(e,'signatureImage'))}/></label>:check('meta','electronicIssueConfirmed','I confirm electronic issuance in accordance with the Information Technology Act; this is not IRN registration or a digital signing service.')}
 </div></details>
 </div><InvoiceAmounts invoice={invoice} totals={validation.totals} taxes={taxes}/></div>
 <details id="invoice-compliance" className="invoice-disclosure" open={reviewed}><summary>Review tax & issuance requirements</summary><div className="invoice-disclosure-body">
 {select('meta','reverseCharge','Reverse charge',[['no','No — ordinary forward charge'],['yes','Yes — unsupported here']])}
 {invoice.type==='b2c'?select('meta','dynamicQrStatus','B2C statutory dynamic QR applicability',[['unknown','Not reviewed'],['not-required','Not required for this seller/supply'],['required','Required — integration unavailable']]):select('meta','einvoiceStatus','E-invoice / IRN applicability',[['unknown','Not reviewed'],['not-required','Not required'],['exempt','Statutorily exempt supplier/supply'],['required','Required — IRN registration unavailable']])}
 {invoice.meta.einvoiceStatus==='exempt'&&input('meta','einvoiceExemption','Reviewed statutory e-invoice exemption')}
 <p className="invoice-message">E-invoicing generally covers notified B2B/export supplies where aggregate turnover exceeded ₹5 crore in any covered financial year since 2017–18, effective 1 August 2023, subject to supplier/supply exemptions. The ₹10 crore-and-above cohort has a 30-day reporting limit from 1 April 2025. <a href={RULES.einvoice} target="_blank" rel="noreferrer">Official IRP references</a>. A PDF is not a registered e-invoice. Review the turnover threshold, covered supplies, exemptions and reporting deadlines on the official GST portal. Applicable/uncertain IRN or dynamic QR cases cannot be finalized here. No IRN or statutory QR is fabricated.</p>
 {check('meta','complianceReviewed','I reviewed classification, recipient particulars, place of supply, forward charge, export treatment and e-invoice applicability for this invoice.')}
 </div></details>
 </fieldset>
 <button className="invoice-continue" onClick={()=>setReviewed(true)}>Review invoice</button>
 <section id="invoice-review-summary" className="invoice-review" aria-label="Invoice validation"><h3>Review before finalization</h3>{validation.totals&&<p>{invoice.currency} {validation.totals.total.toFixed(2)} total · {invoice.currency} {validation.totals.balance.toFixed(2)} balance due. Decimal half-up line rounding; INR final invoice rounds to whole rupees, foreign currency to minor units.</p>}{reviewed&&validation.errors.length?<ul>{validation.errors.map(e=><li key={e}><button type="button" onClick={()=>goToError(e)}>{e}</button></li>)}</ul>:<p>{reviewed?'Supported checks passed. Local GSTIN checks are not government verification.':'Complete the invoice, then review before finalizing.'}</p>}</section>
 </div><aside className="invoice-live-panel" aria-label="Live invoice preview"><div className="invoice-preview-toolbar"><strong>Live preview</strong><button onClick={()=>{setDesignOpen(v=>!v);setMobileView('edit');}}>Change design</button></div><p className="invoice-preview-caption">{TEMPLATES.find(t=>t.id===invoice.template)?.name} · Draft layout preview</p><InvoiceLivePreview invoice={invoice} validation={validation}/><p className="invoice-preview-caption">Use Preview PDF to check the exact downloaded document.</p></aside></div>
 {classification&&<dialog ref={rateDialog} className="invoice-rate-modal" aria-labelledby="invoice-rate-title" onCancel={e=>{e.preventDefault();setClassification(null);}}>
 <header><div><h3 id="invoice-rate-title">Select GST rate</h3><p>Line {invoice.items.findIndex(v=>v.id===classification.itemId)+1} · Review classification and applicable tax.</p></div><button type="button" autoFocus aria-label="Close GST rate selection" onClick={()=>setClassification(null)}>×</button></header>
 <div className="invoice-rate-body"><GstRateReference key={`${classification.itemId}-${classification.entry.kind}-${classification.entry.code}`} entry={classification.entry} onApply={rate=>{update(i=>({...i,meta:{...i.meta,complianceReviewed:false},items:i.items.map(v=>v.id===classification.itemId?{...v,gstRate:String(rate)}:v)}));setClassification(null);}}/></div>
 <footer><button type="button" onClick={()=>setClassification(null)}>Enter verified rate manually</button></footer>
 </dialog>}
 {preview&&<section ref={pdfDialog} className="invoice-pdf-modal" role="dialog" aria-modal="true" aria-label="PDF preview"><h3>PDF preview</h3><iframe title="Invoice PDF preview" src={preview} className="invoice-preview"/><button onClick={()=>setPreview('')}>Close preview</button></section>}
 {session&&<details className="invoice-disclosure"><summary>Saved invoice history</summary><div className="invoice-disclosure-body">{accountError&&<p role="status">{accountError}</p>}<input aria-label="Search invoice history" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search invoice numbers"/><button disabled={busy} onClick={()=>run(async()=>setAccount(await invoiceRequest(null,`?q=${encodeURIComponent(query)}`)))}>Search history</button>{account?.invoices?.filter(row=>row.invoice_number.toLowerCase().includes(query.toLowerCase())).map(row=><p key={row.id}>{row.invoice_number} · {row.invoice_type} · {row.created_at.slice(0,10)} <button disabled={busy} onClick={()=>run(async()=>{const data=await invoiceRequest(null,`?id=${row.id}`);setDraft({requestId:crypto.randomUUID(),invoice:data.snapshot});setFinalized(row.id);})}>View saved invoice</button> <button disabled={busy} onClick={()=>run(async()=>{const blob=await invoiceRequest(null,`?id=${row.id}&download=1`);directDownloadBlob(blob,`invoice-${row.invoice_number}.pdf`);})}>Download</button></p>)}{account?.hasMore&&<button disabled={busy} onClick={()=>run(async()=>{const data=await invoiceRequest(null,`?offset=${account.invoices.length}&q=${encodeURIComponent(query)}`);setAccount(a=>({...a,hasMore:data.hasMore,invoices:[...a.invoices,...data.invoices]}));})}>Load more invoices</button>}</div></details>}
 </div>;
}
