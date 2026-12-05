import { calculateWeightPrice } from '../../engines/weightPrice';
import { useExportFeedback } from '../../lib/feedback/useTaskFeedback';
import { useState } from 'react';
import { Field, Result, SelectField } from '../../components/tools/ToolFields';
import { FileUploadWithDrive } from '../../components/tools/FileUploadWithDrive';
import { money, num, downloadBlob } from '../../lib/toolFormat';
import { csvToXlsx, jsonToXlsx, xlsxToCsv } from '../../engines/spreadsheet';
import { ExportActions } from '../developer/DeveloperTools';

export function Converter({ type }) {
  const configs = {
    length: { units: { mm: 1, cm: 10, m: 1000, km: 1000000, in: 25.4, ft: 304.8, mi: 1609344 }, labels: { mm: 'Millimetres', cm: 'Centimetres', m: 'Metres', km: 'Kilometres', in: 'Inches', ft: 'Feet', mi: 'Miles' } },
    weight: { units: { g: 1, kg: 1000, oz: 28.349523125, lb: 453.59237, t: 1000000 }, labels: { g: 'Grams', kg: 'Kilograms', oz: 'Ounces', lb: 'Pounds', t: 'Tonnes' } },
    time: { units: { s: 1, min: 60, h: 3600, d: 86400 }, labels: { s: 'Seconds', min: 'Minutes', h: 'Hours', d: 'Days' } }
  };
  const cfg = configs[type]; const keys = Object.keys(cfg.units);
  const [value, setValue] = useState('1'); const [from, setFrom] = useState(keys[0]); const [to, setTo] = useState(keys[1] || keys[0]);
  const [unitPrice, setUnitPrice] = useState('');
  const [priceBasis, setPriceBasis] = useState('from');
  const pricingUnit = priceBasis === 'to' ? to : from;
  const result = num(value) * cfg.units[from] / cfg.units[to];
  const price = type === 'weight' ? calculateWeightPrice({ value, unitPrice, fromFactor: cfg.units[from], pricingFactor: cfg.units[pricingUnit] }) : null;
  const priceText = price === null ? '' : price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const text = `${value} ${cfg.labels[from]} = ${Number.isFinite(result) ? result.toLocaleString('en-IN', { maximumFractionDigits: 8 }) : 'Invalid'} ${cfg.labels[to]}`;

  return (
    <div className="grid lg:grid-cols-12 gap-6 sm:gap-8">
      <div className="lg:col-span-7 space-y-4">
        <Field label="Value" value={value} onChange={setValue} />
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">From</span>
            <select value={from} onChange={e => setFrom(e.target.value)} className="mt-1.5 w-full rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 px-4 py-3 text-base text-stone-900 dark:text-stone-100 min-h-[44px]">
              {keys.map(k => <option key={k} value={k}>{cfg.labels[k]}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">To</span>
            <select value={to} onChange={e => setTo(e.target.value)} className="mt-1.5 w-full rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 px-4 py-3 text-base text-stone-900 dark:text-stone-100 min-h-[44px]">
              {keys.map(k => <option key={k} value={k}>{cfg.labels[k]}</option>)}
            </select>
          </label>
        </div>
      </div>
      <div className="lg:col-span-5 lg:sticky lg:top-20 h-fit space-y-4">
        <Result label="Converted value" value={text} highlight />
        {type === 'weight' && (
          <section className="border-t border-[var(--orbit-border)] pt-4 space-y-3">
            <h3 className="font-semibold">Weight to price calculator</h3>
            <SelectField label="Price basis" value={priceBasis} onChange={setPriceBasis}>
              <option value="from">Per {from} (From — {cfg.labels[from]})</option>
              <option value="to">Per {to} (To — {cfg.labels[to]})</option>
            </SelectField>
            <Field label={`Price per ${pricingUnit}`} value={unitPrice} onChange={setUnitPrice} />
            {price !== null && <Result label="Total price for entered weight" value={priceText} highlight />}
            {price !== null && <p className="text-xs text-stone-500">{(Number(value) * cfg.units[from] / cfg.units[pricingUnit]).toLocaleString('en-IN', {maximumFractionDigits: 8})} {pricingUnit} × {unitPrice} per {pricingUnit}</p>}
            <p className="text-xs text-stone-500">Enter the price per selected unit in your preferred currency. The result uses the same currency.</p>
          </section>
        )}
        <ExportActions content={price === null ? text : `${text}\nUnit price: ${unitPrice} per ${pricingUnit}\nTotal price: ${priceText}`} filename={`orbitboard-${type}-conversion.txt`} />
      </div>
    </div>
  );
}

export function TemperatureConverter() {
  const [value, setValue] = useState('25'); const [from, setFrom] = useState('C'); const [to, setTo] = useState('F');
  const toC = v => from === 'C' ? v : from === 'F' ? (v - 32) * 5 / 9 : v - 273.15;
  const c = toC(num(value)); const result = to === 'C' ? c : to === 'F' ? c * 9 / 5 + 32 : c + 273.15;
  const text = `${value} ${from} = ${Number.isFinite(result) ? result.toFixed(6) : 'Invalid'} ${to}`;

  return (
    <div className="grid lg:grid-cols-12 gap-6 sm:gap-8">
      <div className="lg:col-span-7 space-y-4">
        <Field label="Temperature" value={value} onChange={setValue} />
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block"><span className="text-xs font-semibold text-stone-700 dark:text-stone-300">From</span>
            <select value={from} onChange={e => setFrom(e.target.value)} className="mt-1.5 w-full rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 px-4 py-3 text-base text-stone-900 dark:text-stone-100 min-h-[44px]">
              <option value="C">Celsius</option><option value="F">Fahrenheit</option><option value="K">Kelvin</option>
            </select>
          </label>
          <label className="block"><span className="text-xs font-semibold text-stone-700 dark:text-stone-300">To</span>
            <select value={to} onChange={e => setTo(e.target.value)} className="mt-1.5 w-full rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 px-4 py-3 text-base text-stone-900 dark:text-stone-100 min-h-[44px]">
              <option value="C">Celsius</option><option value="F">Fahrenheit</option><option value="K">Kelvin</option>
            </select>
          </label>
        </div>
      </div>
      <div className="lg:col-span-5 lg:sticky lg:top-20 h-fit space-y-4">
        <Result label="Converted value" value={text} highlight />
        <ExportActions content={text} filename="orbitboard-temperature-conversion.txt" />
      </div>
    </div>
  );
}

export function ImageConverter({ format }) {
  const [file, setFile] = useState(null);
  const [quality, setQuality] = useState('0.92');
  const [preview, setPreview] = useState('');
  const [status, setStatus] = useState('');
  const isJpg = format === 'image/jpeg'; const ext = isJpg ? 'jpg' : 'png';

  const convert = async () => {
    if (!file) { setStatus('Choose an image first.'); return; }
    setStatus('Converting...');
    const url = URL.createObjectURL(file);
    try {
      const image = await new Promise((resolve, reject) => {
        const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = url;
      });
      const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (isJpg) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      ctx.drawImage(image, 0, 0);
      setPreview(canvas.toDataURL('image/' + (isJpg ? 'jpeg' : 'png'), isJpg ? Number(quality) : undefined));
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/' + (isJpg ? 'jpeg' : 'png'), isJpg ? Number(quality) : undefined));
      if (!blob) throw new Error('Could not create output image');
      const toolSlug = isJpg ? 'png-to-jpg' : 'jpg-to-png';
      downloadBlob(blob, `orbitboard-${toolSlug}.${ext}`, toolSlug);
      setStatus('Done — your converted image is ready.');
    } catch { setStatus('Could not convert this image. Try another file.'); }
    finally { URL.revokeObjectURL(url); }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 sm:gap-8">
      <div className="lg:col-span-7 space-y-4">
        <FileUploadWithDrive
          label="Image file"
          accept="image/*"
          file={file}
          onFileSelect={f => { setFile(f); setStatus(''); }}
          onClear={() => { setFile(null); setStatus(''); }}
        />
        {isJpg && (
          <label className="block">
            <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">JPG Quality: {Math.round(Number(quality) * 100)}%</span>
            <input type="range" min="0.5" max="1" step="0.01" value={quality} onChange={e => setQuality(e.target.value)} className="mt-2 w-full" />
          </label>
        )}
        <button onClick={convert} className="rounded-xl bg-accent-600 px-5 py-3 text-sm font-semibold text-white hover:bg-accent-500 min-h-[44px] min-w-[44px]">
          Convert to {ext.toUpperCase()}
        </button>
      </div>
      <div className="lg:col-span-5 lg:sticky lg:top-20 h-fit space-y-3">
        {preview && <img src={preview} alt="Converted preview" className="max-h-72 max-w-full rounded-2xl border border-[var(--orbit-border)] object-contain" />}
        {status && <p aria-live="polite" className="text-sm font-medium text-stone-700 dark:text-stone-300">{status}</p>}
      </div>
    </div>
  );
}

export function Percentage() {
  const [value,setValue]=useState('100'),[pct,setPct]=useState('20'),[unit,setUnit]=useState('1'),[comparison,setComparison]=useState('');
  const valid=value.trim()!==''&&pct.trim()!==''&&Number.isFinite(Number(value))&&Number.isFinite(Number(pct));
  const base=Number(value)*Number(unit),amount=base*Number(pct)/100;
  const other=Number(comparison)*Number(unit),hasComparison=comparison.trim()!==''&&Number.isFinite(other)&&valid;
  const fmt=n=>n.toLocaleString('en-IN',{maximumFractionDigits:6});
  return <div className="grid lg:grid-cols-12 gap-6"><div className="lg:col-span-7 space-y-4">
    <Field label="Base value" value={value} onChange={setValue}/>
    <label className="block text-sm">Number unit<select className="orbit-control w-full border rounded-md" value={unit} onChange={e=>setUnit(e.target.value)}><option value="1">Number</option><option value="100000">Lakh</option><option value="10000000">Crore</option></select></label>
    <Field label="Percentage (%)" value={pct} onChange={setPct}/>
    <Field label="Comparison value (optional, same unit)" value={comparison} onChange={setComparison}/>
  </div><div className="lg:col-span-5 space-y-3">{valid&&Number.isFinite(amount)&&<><Result label="Percentage amount" value={fmt(amount)} highlight/><Result label="Value after increase" value={fmt(base+amount)}/><Result label="Value after decrease / discount" value={fmt(base-amount)}/>{hasComparison&&base!==0&&<><Result label="Comparison as % of base (e.g. marks)" value={fmt(other/base*100)+'%'}/><Result label="Percentage change from base" value={fmt((other-base)/base*100)+'%'}/></>}{hasComparison&&base===0&&<p className="text-sm">Percentage comparison is undefined when the base is zero.</p>}</>}</div></div>;
}

export function ImageResizer() {
  const [file, setFile] = useState(null), [width, setWidth] = useState('1200'), [height, setHeight] = useState(''), [quality] = useState('0.9'), [format] = useState('image/jpeg'), [preview, setPreview] = useState(''), [status, setStatus] = useState('');
  const resize = async () => {
    if (!file) { setStatus('Choose an image first.'); return; }
    const url = URL.createObjectURL(file);
    try {
      const image = await new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = url; });
      const targetWidth = Math.max(1, Math.round(Number(width) || image.naturalWidth));
      const targetHeight = height ? Math.max(1, Math.round(Number(height))) : Math.max(1, Math.round(image.naturalHeight * targetWidth / image.naturalWidth));
      const canvas = document.createElement('canvas'); canvas.width = targetWidth; canvas.height = targetHeight;
      const ctx = canvas.getContext('2d'); if (format === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, targetWidth, targetHeight); } ctx.drawImage(image, 0, 0, targetWidth, targetHeight);
      const data = canvas.toDataURL(format, Number(quality)); setPreview(data);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, format, Number(quality)));
      const ext = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';
      downloadBlob(blob, 'orbitboard-image-resizer.' + ext, 'image-resizer');
      setStatus('Resized image is ready. Download it from the preview.');
    } catch { setStatus('Could not resize this image.'); } finally { URL.revokeObjectURL(url); }
  };

  return (
    <div className="space-y-4">
      <FileUploadWithDrive
        label="Upload Image"
        accept="image/*"
        file={file}
        onFileSelect={f => { setFile(f); setStatus(''); }}
        onClear={() => { setFile(null); setStatus(''); }}
      />
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Width (px)" value={width} onChange={setWidth} />
        <Field label="Height (px, optional)" value={height} onChange={setHeight} placeholder="Auto from aspect ratio" />
      </div>
      <button onClick={resize} className="rounded-xl bg-accent-600 text-white px-5 py-3 text-sm font-semibold min-h-[44px]">Resize & Download</button>
      {preview && <img src={preview} alt="Resized preview" className="max-h-72 max-w-full rounded-2xl border border-[var(--orbit-border)] object-contain" />}
      {status && <p aria-live="polite" className="text-sm font-medium text-stone-700 dark:text-stone-300">{status}</p>}
    </div>
  );
}

export function SvgToPng() {
  const [input, setInput] = useState('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450"><rect width="800" height="450" fill="#111827"/><text x="400" y="235" text-anchor="middle" font-family="Arial" font-size="42" fill="white">OrbitBoard</text></svg>');
  const [scale, setScale] = useState('1'), [preview, setPreview] = useState(''), [status, setStatus] = useState('');
  const convert = async () => {
    try {
      const blob = new Blob([input], { type: 'image/svg+xml' }), url = URL.createObjectURL(blob);
      const image = await new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = url; });
      const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(image.naturalWidth * Number(scale))); canvas.height = Math.max(1, Math.round(image.naturalHeight * Number(scale)));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/png'); setPreview(data);
      const out = await new Promise(resolve => canvas.toBlob(resolve, 'image/png')); downloadBlob(out, 'orbitboard-svg-to-png.png', 'svg-to-png'); setStatus('PNG is ready. Download it from the preview.'); URL.revokeObjectURL(url);
    } catch { setStatus('Invalid SVG or conversion failed.'); }
  };

  return (
    <div className="space-y-4">
      <textarea value={input} onChange={e => setInput(e.target.value)} className="w-full h-48 rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 font-mono text-base min-h-[44px]" />
      <Field label="Scale" value={scale} onChange={setScale} />
      <button onClick={convert} className="rounded-xl bg-accent-600 text-white px-5 py-3 text-sm font-semibold min-h-[44px]">Convert to PNG</button>
      {preview && <img src={preview} alt="Converted PNG" className="max-h-72 max-w-full rounded-2xl border border-[var(--orbit-border)] object-contain" />}
      {status && <p aria-live="polite" className="text-sm font-medium text-stone-700 dark:text-stone-300">{status}</p>}
    </div>
  );
}

export function ImageMetadataRemover() {
  const [file, setFile] = useState(null), [format] = useState('image/jpeg'), [status, setStatus] = useState('');
  const clean = async () => {
    if (!file) { setStatus('Choose an image first.'); return; }
    const url = URL.createObjectURL(file);
    try {
      const image = await new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = url; });
      const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const ctx = canvas.getContext('2d'); if (format === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      ctx.drawImage(image, 0, 0); const blob = await new Promise(resolve => canvas.toBlob(resolve, format, 0.95));
      const ext = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';
      downloadBlob(blob, 'orbitboard-image-metadata-remover.' + ext, 'image-metadata-remover'); setStatus('Re-encoded image is ready. Download it from the preview.');
    } catch { setStatus('Could not process this image.') } finally { URL.revokeObjectURL(url); }
  };

  return (
    <div className="space-y-4">
      <FileUploadWithDrive
        label="Select Image"
        accept="image/*"
        file={file}
        onFileSelect={f => { setFile(f); setStatus('') }}
        onClear={() => { setFile(null); setStatus('') }}
      />
      <button onClick={clean} className="rounded-xl bg-accent-600 text-white px-5 py-3 text-sm font-semibold min-h-[44px]">Remove Metadata & Download</button>
      {status && <p aria-live="polite" className="text-sm font-medium text-stone-700 dark:text-stone-300">{status}</p>}
    </div>
  );
}

export function ImageCompressor() {
  const [file,setFile]=useState(null),[quality,setQuality]=useState('0.8'),[format,setFormat]=useState('image/jpeg'),[target,setTarget]=useState(''),[unit,setUnit]=useState('KB'),[status,setStatus]=useState(''),[result,setResult]=useState(null),[busy,setBusy]=useState(false);
  const reset=f=>{setFile(f);setResult(null);setStatus('');};
  const compress=async()=>{
    if(!file||busy)return;
    const limit=target.trim()?Number(target)*(unit==='MB'?1024*1024:1024):null;
    if(limit!==null&&(!Number.isFinite(limit)||limit<1024)){setStatus('Enter a target size of at least 1 KB.');return;}
    setBusy(true);setResult(null);setStatus('Compressing locally…');
    const url=URL.createObjectURL(file);
    try{
      const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=url;});
      const canvas=document.createElement('canvas');
      const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
      let best=null,output=null;
      const encode=async(q)=>{const blob=await new Promise(resolve=>canvas.toBlob(resolve,format,q));if(!blob||blob.type!==format)throw Error('Selected format is not supported by this browser.');return blob;};
      for(let step=0;step<(limit===null?1:10);step++){
        const scale=Math.pow(0.75,step);
        canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
        if(format==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);}
        ctx.drawImage(image,0,0,canvas.width,canvas.height);
        const qualities=limit===null?[Number(quality)]:[Number(quality),0.65,0.45,0.25,0.1].filter((q,i,arr)=>i===0||q<arr[0]);
        for(const q of qualities){
          const blob=await encode(q);
          const candidate={blob,width:canvas.width,height:canvas.height};
          if(!best||blob.size<best.blob.size)best=candidate;
          if(limit===null||blob.size<=limit){output=candidate;break;}
        }
        if(output)break;
      }
      output=output||best;
      setResult({...output,original:file.size});
      setStatus(limit!==null&&output.blob.size>limit?'Target could not be reached. Try a larger limit.':'Image ready to download.');
    }catch(e){setStatus(e.message||'Could not compress this image.');}
    finally{URL.revokeObjectURL(url);setBusy(false);}
  };
  const download=()=>{if(result)downloadBlob(result.blob,'orbitboard-image-compressor.'+(result.blob.type==='image/webp'?'webp':'jpg'),'image-compressor');};
  return <div className="grid lg:grid-cols-12 gap-6">
    <div className="lg:col-span-7 space-y-4">
      <FileUploadWithDrive label="Select image to compress" accept="image/*" file={file} onFileSelect={f=>{if(!busy)reset(f);}} onClear={()=>{if(!busy)reset(null);}}/>
      <fieldset disabled={busy} className="space-y-4">
        <label className="block text-sm font-medium">Output format<select className="orbit-control mt-1 w-full rounded-md border" value={format} onChange={e=>{setFormat(e.target.value);setResult(null);setStatus('');}}><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option></select></label>
        <label className="block text-sm font-medium">Quality: {Math.round(Number(quality)*100)}%<input className="block w-full" type="range" min="0.1" max="1" step="0.05" value={quality} onChange={e=>{setQuality(e.target.value);setResult(null);setStatus('');}}/></label>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-end"><label className="block min-w-0 text-sm font-medium">Target size (optional)<input type="number" min="0.001" step="any" className="orbit-control mt-1 w-full rounded-md border" placeholder="e.g. 100" value={target} onChange={e=>{setTarget(e.target.value);setResult(null);setStatus('');}}/></label><label className="block text-sm font-medium">Unit<select className="orbit-control block mt-1 w-full min-w-[88px] rounded-md border" value={unit} onChange={e=>{setUnit(e.target.value);setResult(null);setStatus('');}}><option>KB</option><option>MB</option></select></label></div>
        <p className="text-xs text-stone-500">Target mode may reduce dimensions. 1 MB = 1024 KB here. JPEG replaces transparent areas with white.</p>
      </fieldset>
      <button type="button" disabled={!file||busy} onClick={compress} className="rounded-md bg-accent-600 text-white px-5 py-3 min-h-11 font-semibold disabled:opacity-50">{busy?'Compressing…':'Compress image'}</button>
    </div>
    <div className="lg:col-span-5 space-y-3">
      {result&&<><Result label="Original size" value={(result.original/1024).toFixed(1)+' KB'}/><Result label="Output size" value={(result.blob.size/1024).toFixed(1)+' KB'} highlight/><Result label="Dimensions" value={result.width+' × '+result.height}/><Result label="Size reduction" value={((1-result.blob.size/result.original)*100).toFixed(1)+'%'}/><button type="button" onClick={download} className="rounded-md bg-accent-600 text-white px-5 py-3 min-h-11 font-semibold">Download image</button></>}
      {status&&<p role="status" className="text-sm">{status}</p>}
    </div>
  </div>;
}

export function SpreadsheetFileTool({ type }) {
  const feedback = useExportFeedback('spreadsheet');
  const [file, setFile] = useState(null), [text, setText] = useState(''), [status, setStatus] = useState(''), [busy, setBusy] = useState(false);
  const isJson = type === 'json-to-xlsx', isCsv = type === 'csv-to-xlsx';

  const convert = async () => {
    if (!file && !text.trim()) { setStatus(isJson ? 'Paste a JSON array first.' : 'Paste CSV or choose a file first.'); return false; }
    setBusy(true); setStatus('Converting locally…');
    try {
      if (type === 'xlsx-to-csv') {
        const csv = await xlsxToCsv(file); setText(csv); setStatus('CSV generated locally.'); return;
      }
      const input = isCsv && file ? await file.text() : text;
      const bytes = isJson ? jsonToXlsx(text) : await csvToXlsx(input);
      const finalSlug = isCsv ? 'csv-to-excel' : 'json-to-excel';
      const filename = `orbitboard-${finalSlug}.xlsx`;
      downloadBlob(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), filename, finalSlug);
      setStatus('Your spreadsheet is ready.');
    } catch (e) { setStatus(e.message || 'Could not convert this spreadsheet.'); throw e; }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      {type === 'xlsx-to-csv' ? (
        <FileUploadWithDrive
          label="Excel Spreadsheet (.xlsx, .xls)"
          accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          file={file}
          onFileSelect={f => { setFile(f); setText(''); setStatus('') }}
          onClear={() => { setFile(null); setText(''); setStatus('') }}
        />
      ) : (
        <>
          {isCsv && (
            <FileUploadWithDrive
              label="CSV File"
              accept=".csv,text/csv"
              file={file}
              onFileSelect={f => { setFile(f); setText(''); setStatus('') }}
              onClear={() => { setFile(null); setText(''); setStatus('') }}
            />
          )}
          <textarea value={text} onChange={e => { setText(e.target.value); if (isCsv) setFile(null) }} placeholder={isJson ? 'Paste a JSON array of objects…' : 'Paste CSV data or choose a file…'} className="w-full h-64 rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 font-mono text-base min-h-[44px]" />
        </>
      )}
      <button disabled={busy || feedback.busy} onClick={() => feedback.run(convert, type === 'xlsx-to-csv' ? 'csv' : 'xlsx')} className="rounded-xl bg-accent-600 text-white px-5 py-3 text-sm font-semibold min-h-[44px] disabled:opacity-50">
        {busy ? 'Converting…' : type === 'xlsx-to-csv' ? 'Convert to CSV' : 'Convert to XLSX'}
      </button>
      {type === 'xlsx-to-csv' && text && (
        <div className="overflow-x-auto no-scrollbar">
          <textarea readOnly value={text} className="w-full h-64 rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 font-mono text-base" />
          <ExportActions content={text} filename="orbitboard-data.csv" />
        </div>
      )}
      {status && <p aria-live="polite" className="text-sm font-medium text-stone-700 dark:text-stone-300">{status}</p>}
    </div>
  );
}

export function CsvToJson() {
  const [input, setInput] = useState('name,role\nJohn Doe,Customer Success\nAlex Smith,Developer'), [output, setOutput] = useState(''), [error, setError] = useState('');
  const convert = () => { try { const rows = input.trim().split(/\r?\n/).filter(Boolean).map(row => row.split(',').map(v => v.trim())); if (rows.length < 2) throw new Error('Add a header row and data rows.'); const headers = rows[0]; setOutput(JSON.stringify(rows.slice(1).map(row => Object.fromEntries(headers.map((h, i) => [h, row[i] ?? '']))), null, 2)); setError(''); } catch (e) { setError(e.message); setOutput(''); } };

  return (
    <div className="space-y-4">
      <textarea value={input} onChange={e => setInput(e.target.value)} className="w-full h-52 rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 font-mono text-base min-h-[44px]" />
      <button onClick={convert} className="rounded-xl bg-accent-600 text-white px-5 py-3 text-sm font-semibold min-h-[44px]">Convert to JSON</button>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {output && (
        <div className="overflow-x-auto no-scrollbar space-y-3">
          <textarea readOnly value={output} className="w-full h-56 rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 font-mono text-base" />
          <ExportActions content={output} filename="orbitboard-data.json" />
        </div>
      )}
    </div>
  );
}
