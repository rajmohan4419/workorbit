import { IMAGE_CONVERTER_SOURCES, validateImageSource } from '../../lib/imageSourceValidation';
import { convertTemperature, TEMPERATURE_UNITS } from '../../engines/temperature';
import { calculateWeightPrice } from '../../engines/weightPrice';
import { useExportFeedback } from '../../lib/feedback/useTaskFeedback';
import { useState } from 'react';
import { Field, Result, SelectField } from '../../components/tools/ToolFields';
import { FileUploadWithDrive } from '../../components/tools/FileUploadWithDrive';
import { num, downloadBlob } from '../../lib/toolFormat';
import { csvToXlsx, jsonToXlsx, xlsxToCsv } from '../../engines/spreadsheet';
import { ExportActions, LocalTextFileInput } from '../developer/DeveloperTools';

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
  const [value,setValue]=useState('25'),[from,setFrom]=useState('C'),[to,setTo]=useState('F');
  const result=convertTemperature(value,from,to);
  const fmt=n=>Number(n.toFixed(8)).toLocaleString('en-IN',{maximumFractionDigits:8});
  const text=result===null?'':fmt(Number(value))+' '+TEMPERATURE_UNITS[from]+' = '+fmt(result)+' '+TEMPERATURE_UNITS[to];
  const options=Object.entries(TEMPERATURE_UNITS).map(([key,label])=><option key={key} value={key}>{label}</option>);
  return <div className="grid lg:grid-cols-12 gap-6">
    <section className="lg:col-span-7 space-y-4">
      <label className="block text-sm font-semibold">Temperature<input type="number" step="any" value={value} onChange={e=>setValue(e.target.value)} className="orbit-control mt-1 w-full rounded-xl border border-[var(--orbit-border)]"/></label>
      <p className="text-xs text-stone-500">Enter a temperature, including negative Celsius or Fahrenheit values.</p>
      <div className="grid sm:grid-cols-2 gap-4"><SelectField label="From" value={from} onChange={setFrom}>{options}</SelectField><SelectField label="To" value={to} onChange={setTo}>{options}</SelectField></div>
      <button type="button" onClick={()=>{setFrom(to);setTo(from);if(result!==null)setValue(String(result));}} className="rounded-lg border border-[var(--orbit-border)] px-4 min-h-11 text-sm font-semibold">Swap units</button>
      <h3 className="font-semibold text-sm">Try a common temperature</h3>
      <div className="flex flex-wrap gap-2">{[['Freezing water','0'],['Room temperature','25'],['Body temperature example','37'],['Boiling water','100']].map(([label,v])=><button type="button" key={label} onClick={()=>{setFrom('C');setValue(v);}} className="rounded-lg border border-[var(--orbit-border)] px-3 py-2 text-xs">{label} ({v}°C)</button>)}</div>
      <p className="text-xs text-stone-500">Water reference points assume standard atmospheric pressure. Rankine and Kelvin use absolute scales; Réaumur uses 0 for freezing and 80 for boiling water.</p>
    </section>
    <section className="lg:col-span-5 space-y-3">
      {result===null?<p role="status" className="text-sm">Enter a valid temperature at or above absolute zero.</p>:<><Result label="Converted temperature" value={text} highlight/><h3 className="font-semibold text-sm">Equivalent temperatures</h3>{Object.entries(TEMPERATURE_UNITS).filter(([key])=>key!==to).map(([key,label])=><Result key={key} label={label} value={fmt(convertTemperature(value,from,key))}/>)}<ExportActions content={text} filename="orbitboard-temperature-conversion.txt"/></>}
    </section>
  </div>;
}

export function ImageConverter({ format, toolSlug }) {
  const [file, setFile] = useState(null);
  const [quality, setQuality] = useState('0.92');
  const [result, setResult] = useState(null);
  const [zoom, setZoom] = useState(100);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const isJpg = format === 'image/jpeg'; const ext = isJpg ? 'jpg' : 'png';
  const slug = toolSlug || (isJpg ? 'png-to-jpg' : 'jpg-to-png');
  const source = IMAGE_CONVERTER_SOURCES[slug];
  const feedback = useExportFeedback('image');
  const clearResult = () => { setResult(null); setZoom(100); setStatus(''); };
  const selectFile = f => { if (!busy && !feedback.busy) { setFile(f); clearResult(); } };
  const sizeLabel = bytes => bytes >= 1048576 ? (bytes/1048576).toFixed(2)+' MB' : bytes >= 1024 ? (bytes/1024).toFixed(1)+' KB' : bytes+' bytes';

  const convert = async () => {
    if (!file || busy || feedback.busy) return;
    clearResult(); setBusy(true);
    try {
      await feedback.run(async () => {
        const problem=await validateImageSource(file,source);
        if(problem)throw new Error(problem);
        const url = URL.createObjectURL(file);
        try {
          const image = await new Promise((resolve,reject) => {
            const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = url;
          });
          const width=image.naturalWidth, height=image.naturalHeight;
          if (!width || !height || width>16384 || height>16384 || width*height>40000000) throw new Error('Image dimensions exceed the supported limit.');
          const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Canvas unavailable');
          if (isJpg) { ctx.fillStyle = '#fff'; ctx.fillRect(0,0,width,height); }
          ctx.drawImage(image,0,0);
          const blob = await new Promise(resolve => canvas.toBlob(resolve,format,isJpg ? Number(quality) : undefined));
          if (!blob || blob.type !== format) throw new Error('Could not create output image.');
          const preview = await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});
          setResult({blob,preview,width,height,original:file.size});
          setStatus('Converted image ready. Review it before downloading.');
        } finally { URL.revokeObjectURL(url); }
      }, ext, 'Your '+ext.toUpperCase()+' is ready.');
    } finally { setBusy(false); }
  };

  const locked=busy||feedback.busy;
  return (
    <div className="grid lg:grid-cols-12 gap-6 sm:gap-8">
      <div className="lg:col-span-5 space-y-4">
        <FileUploadWithDrive key={slug} label={source.name+" image"} accept={source.accept} acceptedTypesLabel={source.name+" only"} validateFile={f=>validateImageSource(f,source)} disabled={locked} file={file} onFileSelect={selectFile} onClear={()=>selectFile(null)}/>
        {file&&<Result label="Uploaded file size" value={sizeLabel(file.size)}/>}
        {isJpg && <label className="block">
          <span className="text-sm font-semibold">JPG Quality: {Math.round(Number(quality)*100)}%</span>
          <input type="range" min="0.5" max="1" step="0.01" value={quality} disabled={locked} onChange={e=>{setQuality(e.target.value);clearResult();}} className="mt-2 w-full"/>
          <span className="text-xs text-stone-500">Higher quality may produce a larger file. Transparent areas become white in JPG.</span>
        </label>}
        <button type="button" disabled={!file||locked} onClick={convert} className="rounded-xl bg-accent-600 px-5 py-3 text-sm font-semibold text-white hover:bg-accent-500 min-h-11 disabled:opacity-50">{locked?'Converting…':'Convert to '+ext.toUpperCase()}</button>
        {status&&<p role="status" className="text-sm">{status}</p>}
      </div>
      <div className="lg:col-span-7 min-w-0 space-y-3">
        {result?<>
          <div className="grid sm:grid-cols-2 gap-3">
            <Result label="Uploaded size" value={sizeLabel(result.original)}/>
            <Result label="Converted size" value={sizeLabel(result.blob.size)} highlight/>
            <Result label="Dimensions" value={result.width+' × '+result.height+' px'}/>
            <Result label="Size change" value={result.original?((result.blob.size/result.original-1)*100).toFixed(1)+'%':'—'}/>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Converted image preview</h3>
            <div className="flex items-center gap-2">
              <button type="button" aria-label="Zoom out" disabled={zoom<=25} onClick={()=>setZoom(z=>Math.max(25,z-25))} className="min-h-11 min-w-11 rounded-lg border disabled:opacity-50">−</button>
              <button type="button" aria-label="Reset zoom" onClick={()=>setZoom(100)} className="min-h-11 px-2 rounded-lg border">{zoom}%</button>
              <button type="button" aria-label="Zoom in" disabled={zoom>=400} onClick={()=>setZoom(z=>Math.min(400,z+25))} className="min-h-11 min-w-11 rounded-lg border disabled:opacity-50">+</button>
            </div>
          </div>
          <div className="max-h-[480px] overflow-auto rounded-xl border border-[var(--orbit-border)] bg-stone-100 dark:bg-stone-900 p-2">
            <img src={result.preview} alt="Converted image preview" className="block max-w-none h-auto" style={{width:zoom+'%'}}/>
          </div>
          <p className="text-xs text-stone-500">100% fits the preview width. Zoom in and scroll to inspect details.</p>
          <button type="button" onClick={()=>downloadBlob(result.blob,'orbitboard-'+slug+'.'+ext,slug)} className="rounded-xl bg-accent-600 px-5 py-3 text-sm font-semibold text-white min-h-11">Preview &amp; download {ext.toUpperCase()}</button>
        </>:<p className="rounded-xl border border-dashed border-[var(--orbit-border)] p-6 text-sm text-stone-500">Upload and convert an image to compare file sizes and inspect the output here.</p>}
      </div>
    </div>
  );
}

export function Percentage() {
  const scenarios = [
    {id:'amount',title:'Find a percentage of a number',hint:'GST, commission or a share of an amount',first:'Total amount',second:'Percentage (%)',example:['100000','18'],formula:'Amount × percentage ÷ 100'},
    {id:'adjust',title:'Increase or decrease a value',hint:'Discounts, price increases or salary hikes',first:'Original amount',second:'Percentage (%)',example:['2000','25'],formula:'Original amount ± (original amount × percentage ÷ 100)'},
    {id:'share',title:'Find what percentage one number is of another',hint:'Exam marks, targets or completion rates',first:'Total possible value',second:'Achieved value',example:['500','425'],formula:'Achieved value ÷ total possible value × 100'},
    {id:'change',title:'Calculate percentage change',hint:'Compare old and new salary, revenue or prices',first:'Original value (before)',second:'New value (after)',example:['50000','60000'],formula:'(New value − original value) ÷ original value × 100'}
  ];
  const [mode,setMode]=useState('amount'),[value,setValue]=useState('100000'),[second,setSecond]=useState('18'),[unit,setUnit]=useState('1');
  const scenario=scenarios.find(s=>s.id===mode);
  const percentInput=mode==='amount'||mode==='adjust';
  const base=Number(value)*Number(unit),other=Number(second)*(percentInput?1:Number(unit));
  const valid=value.trim()!==''&&second.trim()!==''&&Number.isFinite(base)&&Number.isFinite(other);
  const amount=base*(other/100);
  const ratio=base!==0?other/base*100:NaN;
  const change=base!==0?(other-base)/base*100:NaN;
  const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-IN',{maximumFractionDigits:6}):'Undefined';
  const choose=s=>{setMode(s.id);setValue(s.example[0]);setSecond(s.example[1]);setUnit('1');};
  const loadExample=()=>choose(scenario);
  const unitName=unit==='100000'?'lakh':unit==='10000000'?'crore':'number';
  return <div className="space-y-6">
    <section aria-label="Choose calculation type" className="space-y-3">
      <h3 className="font-semibold">What would you like to calculate?</h3>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {scenarios.map(s=><button key={s.id} type="button" aria-pressed={mode===s.id} onClick={()=>choose(s)} className={`text-left rounded-xl border p-4 min-h-24 transition-colors ${mode===s.id?'border-accent-500 bg-accent-50 dark:bg-accent-950/40':'border-[var(--orbit-border)] hover:border-accent-400'}`}><strong className="block text-sm">{s.title}</strong><span className="block mt-2 text-xs leading-5 text-stone-600 dark:text-stone-300">{s.hint}</span></button>)}
      </div>
    </section>
    <div className="grid lg:grid-cols-12 gap-6">
      <section className="lg:col-span-7 space-y-4">
        <Field label={scenario.first} value={value} onChange={setValue}/>
        <p className="text-xs text-stone-500 dark:text-stone-400">{mode==='share'?'Enter the maximum possible amount, marks or target.':mode==='change'?'Enter the earlier amount before the change.':'Enter the amount you want to calculate a percentage of.'}</p>
        <SelectField label="Number unit" value={unit} onChange={setUnit}><option value="1">Number</option><option value="100000">Lakh (1,00,000)</option><option value="10000000">Crore (1,00,00,000)</option></SelectField>
        <p className="text-xs text-stone-500 dark:text-stone-400">{percentInput?'The unit applies only to the amount, not the percentage.':'Both values use the selected unit. Convert both to the same unit first.'} {unit!=='1'&&'Selected unit: '+unitName+'.'}</p>
        <Field label={scenario.second} value={second} onChange={setSecond}/>
        <p className="text-xs text-stone-500 dark:text-stone-400">{percentInput?'Enter 18 for 18%, not 0.18.':mode==='share'?'Enter the actual amount achieved, such as marks scored.':'Enter the new amount after the increase or decrease.'}</p>
        <button type="button" onClick={loadExample} className="rounded-lg border border-[var(--orbit-border)] px-4 py-2 min-h-11 text-sm font-semibold">Try an example</button>
      </section>
      <section className="lg:col-span-5 space-y-3" aria-label="Calculation results">
        <h3 className="font-semibold">Your result</h3>
        {!valid?<p role="status" className="text-sm">Enter two valid numbers to calculate.</p>:!percentInput&&base===0?<p role="status" className="text-sm">A percentage comparison cannot be calculated with a zero starting value.</p>:<>
          {percentInput?<><Result label="Percentage amount" value={fmt(amount)} highlight/>{mode==='adjust'&&<><Result label="Value after increase" value={fmt(base+amount)}/><Result label="Value after decrease / discount" value={fmt(base-amount)}/></>}</>:mode==='share'?<Result label="Achieved percentage" value={fmt(ratio)+'%'} highlight/>:<><Result label="Percentage change" value={fmt(change)+'%'} highlight/><Result label="Difference (new − original)" value={fmt(other-base)}/></>}
          <div className="rounded-xl border border-[var(--orbit-border)] p-4 space-y-2"><h4 className="text-sm font-semibold">How we calculated this</h4><p className="text-sm">{scenario.formula}</p><p className="text-sm break-words">{percentInput?fmt(base)+' × '+fmt(other)+' ÷ 100 = '+fmt(amount):mode==='share'?fmt(other)+' ÷ '+fmt(base)+' × 100 = '+fmt(ratio)+'%':'('+fmt(other)+' − '+fmt(base)+') ÷ '+fmt(base)+' × 100 = '+fmt(change)+'%'}</p></div>
        </>}
      </section>
    </div>
    <section className="border-t border-[var(--orbit-border)] pt-4 space-y-3">
      <h3 className="font-semibold">Common examples</h3>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {['18% of 1 lakh = 18,000','25% discount on 2,000 = 1,500','425 out of 500 marks = 85%','50,000 to 60,000 = 20% increase'].map((example,i)=><button type="button" key={example} onClick={()=>choose(scenarios[i])} className="rounded-xl border border-[var(--orbit-border)] p-3 text-left text-sm hover:border-accent-500"><strong className="block">{example}</strong><span className="block mt-1 text-xs text-stone-500">Use this example</span></button>)}
      </div>
    </section>
  </div>;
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
      <LocalTextFileInput accept=".svg,.txt,image/svg+xml,text/plain" onLoad={setInput} label="Upload SVG file"/>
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
    if (!file && !text.trim()) { setStatus(isJson ? 'Upload JSON or paste a JSON array first.' : 'Paste CSV or choose a file first.'); return false; }
    setBusy(true); setStatus('Converting locally…');
    try {
      if (type === 'xlsx-to-csv') {
        const csv = await xlsxToCsv(file); setText(csv); setStatus('CSV generated locally.'); return;
      }
      const input = file ? await file.text() : text;
      const bytes = isJson ? jsonToXlsx(input.replace(/^\uFEFF/,'')) : await csvToXlsx(input);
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
          {isJson && <LocalTextFileInput accept=".json,.txt,application/json,text/plain" disabled={busy||feedback.busy} onLoad={value=>{setFile(null);setText(value);setStatus('');}} label="Upload JSON file"/>}
          {isCsv && (
            <FileUploadWithDrive
              label="CSV File"
              accept=".csv,text/csv"
              file={file}
              onFileSelect={f => { setFile(f); setText(''); setStatus('') }}
              onClear={() => { setFile(null); setText(''); setStatus('') }}
            />
          )}
          <textarea value={text} onChange={e => { setText(e.target.value); if (isCsv) setFile(null) }} placeholder={isJson ? 'Upload JSON or paste an array of objects…' : 'Paste CSV data or choose a file…'} className="w-full h-64 rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 font-mono text-base min-h-[44px]" />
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
      <LocalTextFileInput accept=".csv,.txt,text/csv,text/plain" onLoad={value=>{setInput(value);setOutput('');setError('');}} label="Upload CSV file"/>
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
