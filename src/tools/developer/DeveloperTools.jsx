import { Link } from 'react-router-dom';
import { Copy, Share2, Globe } from 'lucide-react';
import { unixToUtc,dateToUnix,utcComparisonPath } from '../../lib/unixTimestamp';
import ShareGeneratedFileButton from '../../components/tools/ShareGeneratedFileButton';
import { useExportFeedback } from '../../lib/feedback/useTaskFeedback';
import { directDownloadBlob } from '../../lib/toolFormat';
import { useEffect, useRef, useState } from 'react';
import { Field, Result } from '../../components/tools/ToolFields';
import { num } from '../../lib/toolFormat';

export function LocalTextFileInput({ accept='.txt,text/plain', onLoad, label='Upload file', disabled=false }) {
  const [status,setStatus]=useState('');
  const version=useRef(0),picker=useRef(null);
  async function load(event){
    const file=event.target.files?.[0];event.target.value='';
    if(!file)return;
    const request=++version.current;
    if(file.size>5*1024*1024){setStatus('Choose a text file up to 5 MB.');return;}
    try{
      const value=await file.text();
      if(request!==version.current)return;
      if(value.includes('\u0000')){setStatus('Choose a supported text file, not a binary document.');return;}
      onLoad(value.replace(/^\uFEFF/,''));setStatus('Loaded locally: '+file.name);
    }catch{if(request===version.current)setStatus('Unable to read file. Please try again.');}
  }
  return <div className="space-y-1"><input ref={picker} aria-label={label} type="file" accept={accept} disabled={disabled} onChange={load} className="hidden"/><button type="button" disabled={disabled} onClick={()=>picker.current?.click()} className="rounded-xl bg-accent-600 text-white px-5 py-3 text-sm font-semibold min-h-[44px] disabled:opacity-50">{label}</button><p role="status" className="text-xs text-stone-600 dark:text-stone-300">{status||'Choose a local text file up to 5 MB, or paste below.'}</p></div>;
}

export function ExportActions({ content, filename = 'orbitboard-result.txt' }) {
  const feedback = useExportFeedback('document');
  const [copied, setCopied] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const copy = async () => { try { await navigator.clipboard.writeText(content); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { void 0; } };
  const download = () => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    return directDownloadBlob(blob, filename);
  };

  return (
    <div className="min-w-0 space-y-2 pt-2">
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={copy} className="rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 px-4 py-2.5 text-sm font-semibold hover:border-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-500 h-11 min-h-[44px]">
        {copied ? 'Copied!' : 'Copy result'}
      </button>
      <button type="button" disabled={feedback.busy} onClick={() => feedback.run(download, 'txt', 'Download started.')} className="rounded-xl bg-accent-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-300 h-11 min-h-[44px]">
        Export .txt
      </button>
      {content && <ShareGeneratedFileButton blob={new Blob([content], { type: 'text/plain' })} filename={filename} disabled={feedback.busy} onStatus={setShareStatus} />}
    </div>
    <p role="status" className="text-xs text-stone-600 dark:text-stone-300 break-words">{shareStatus}</p>
    </div>
  );
}

export function PasswordGenerator() {
  const [length, setLength] = useState(16);
  const [useUpper, setUseUpper] = useState(true);
  const [useLower, setUseLower] = useState(true);
  const [useNumbers, setUseNumbers] = useState(true);
  const [useSymbols, setUseSymbols] = useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(false);
  const [copied, setCopied] = useState(false);
  const [password, setPassword] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [confirmReveal, setConfirmReveal] = useState(false);
  useEffect(() => {
    const hide = () => { setRevealed(false); setConfirmReveal(false); };
    const visibility = () => { if (document.hidden) hide(); };
    window.addEventListener('blur', hide);
    document.addEventListener('visibilitychange', visibility);
    return () => { window.removeEventListener('blur', hide); document.removeEventListener('visibilitychange', visibility); };
  }, []);

  const [generatedEntropy, setGeneratedEntropy] = useState(0);
  const entropy = password ? generatedEntropy : 0;
  const strength = !password ? 'Not generated' : entropy < 40 ? 'Weak' : entropy < 65 ? 'Moderate' : entropy < 90 ? 'Strong' : 'Very Strong';
  const level = !password ? 0 : entropy < 40 ? 1 : entropy < 65 ? 2 : entropy < 90 ? 3 : 4;
  const strengthColors = ['bg-red-500', 'bg-amber-500', 'bg-lime-600', 'bg-emerald-600'];

  const generate = () => {
    setRevealed(false); setConfirmReveal(false); setCopied(false);
    let chars = '';
    if (useUpper) chars += excludeAmbiguous ? 'ABCDEFGHJKLMNPQRSTUVWXYZ' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (useLower) chars += excludeAmbiguous ? 'abcdefghijkmnpqrstuvwxyz' : 'abcdefghijklmnopqrstuvwxyz';
    if (useNumbers) chars += excludeAmbiguous ? '23456789' : '0123456789';
    if (useSymbols) chars += '!@#$%^&*()_+-=[]{}|;:,.<>?';
    if (!chars) { setPassword(''); setGeneratedEntropy(0); return; }
    const limit = Math.floor(2 ** 32 / chars.length) * chars.length;
    const sample = new Uint32Array(1);
    let res = '';
    while (res.length < length) {
      crypto.getRandomValues(sample);
      if (sample[0] < limit) res += chars[sample[0] % chars.length];
    }
    setPassword(res);
    setGeneratedEntropy(Math.round(length * Math.log2(chars.length)));
    setCopied(false);
  };

  const copyToClipboard = async () => {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { void 0; }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 sm:gap-8">
      <div className="lg:col-span-7 space-y-5">
        <label className="block space-y-2">
          <div className="flex justify-between items-center text-xs font-semibold text-stone-700 dark:text-stone-300">
            <span>Password Length</span>
            <span className="text-sm font-bold text-accent-700 dark:text-accent-400">{length} characters</span>
          </div>
          <input
            type="range"
            min="8"
            max="64"
            value={length}
            onChange={e => setLength(Number(e.target.value))}
            className="w-full accent-accent-600 h-2 bg-stone-200 dark:bg-stone-800 rounded-lg cursor-pointer"
          />
        </label>

        <div className="space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">Character Types</span>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 px-4 py-3 flex items-center justify-between min-h-[44px] cursor-pointer">
              <span className="text-sm font-medium text-stone-800 dark:text-stone-200">Uppercase (A-Z)</span>
              <input type="checkbox" checked={useUpper} onChange={e => setUseUpper(e.target.checked)} className="w-5 h-5 rounded text-accent-600" />
            </label>

            <label className="rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 px-4 py-3 flex items-center justify-between min-h-[44px] cursor-pointer">
              <span className="text-sm font-medium text-stone-800 dark:text-stone-200">Lowercase (a-z)</span>
              <input type="checkbox" checked={useLower} onChange={e => setUseLower(e.target.checked)} className="w-5 h-5 rounded text-accent-600" />
            </label>

            <label className="rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 px-4 py-3 flex items-center justify-between min-h-[44px] cursor-pointer">
              <span className="text-sm font-medium text-stone-800 dark:text-stone-200">Numbers (0-9)</span>
              <input type="checkbox" checked={useNumbers} onChange={e => setUseNumbers(e.target.checked)} className="w-5 h-5 rounded text-accent-600" />
            </label>

            <label className="rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 px-4 py-3 flex items-center justify-between min-h-[44px] cursor-pointer">
              <span className="text-sm font-medium text-stone-800 dark:text-stone-200">Symbols (!@#$)</span>
              <input type="checkbox" checked={useSymbols} onChange={e => setUseSymbols(e.target.checked)} className="w-5 h-5 rounded text-accent-600" />
            </label>
          </div>

          <label className="rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 px-4 py-3 flex items-center justify-between min-h-[44px] cursor-pointer mt-3">
            <div>
              <span className="block text-sm font-medium text-stone-800 dark:text-stone-200">Exclude Ambiguous Characters</span>
              <span className="block text-xs text-stone-500 dark:text-stone-400">Avoids 0, O, I, l, 1</span>
            </div>
            <input type="checkbox" checked={excludeAmbiguous} onChange={e => setExcludeAmbiguous(e.target.checked)} className="w-5 h-5 rounded text-accent-600" />
          </label>
        </div>

        <button onClick={generate} className="w-full rounded-xl bg-accent-600 text-white py-3 px-5 font-semibold hover:bg-accent-500 transition min-h-[44px]">
          Regenerate Password
        </button>
      </div>

      <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20 h-fit">
        <h3 className="text-sm font-bold uppercase tracking-wider text-accent-700 dark:text-accent-400">Generated Output</h3>

        <div className="rounded-2xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 space-y-3">
          <textarea
            readOnly
            aria-label="Generated password"
            value={password ? (revealed ? password : '•'.repeat(password.length)) : 'Generate a password to get started.'}
            rows={3}
            className="w-full font-mono text-base sm:text-lg break-all text-stone-900 dark:text-stone-100 bg-transparent outline-none resize-none"
          />

          <button type="button" disabled={!password} aria-expanded={confirmReveal} onClick={()=>{if(revealed){setRevealed(false);setConfirmReveal(false);}else setConfirmReveal(v=>!v);}} className="w-full rounded-xl border border-[var(--orbit-border)] px-4 py-2.5 text-sm font-semibold min-h-[44px] disabled:opacity-50">{revealed?'Hide password':'Reveal password'}</button>
          {confirmReveal&&password&&!revealed&&<div role="group" aria-label="Confirm password reveal" className="rounded-xl border border-amber-400 bg-amber-50 dark:bg-amber-950/40 p-3 space-y-3">
            <p className="font-semibold text-amber-900 dark:text-amber-200">Check your surroundings before revealing</p>
            <p className="text-sm">Make sure nobody can see your screen, including people behind you and anyone viewing a screen share.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={()=>{setConfirmReveal(false);setRevealed(true);}} className="rounded-xl bg-accent-600 text-white px-4 py-2.5 text-sm font-semibold min-h-[44px]">I've checked — reveal password</button>
              <button type="button" onClick={()=>setConfirmReveal(false)} className="rounded-xl border border-[var(--orbit-border)] px-4 py-2.5 text-sm font-semibold min-h-[44px]">Cancel</button>
            </div>
          </div>}
          <button
            onClick={copyToClipboard}
            disabled={!password}
            className="w-full rounded-xl bg-accent-600 text-white py-2.5 text-sm font-semibold hover:bg-accent-500 disabled:opacity-50 transition min-h-[44px]"
          >
            {copied ? 'Copied to Clipboard!' : 'Copy Password'}
          </button>
        </div>

        <div className="space-y-3">
          <Result label="Entropy Score" value={`${entropy} bits`} highlight />
          <section className="rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="font-medium text-stone-600 dark:text-stone-300">Password Strength</span>
              <strong aria-live="polite">{strength}</strong>
            </div>
            <div role="meter" aria-label="Estimated password strength" aria-valuemin={0} aria-valuemax={4} aria-valuenow={level} aria-valuetext={strength} className="grid grid-cols-4 gap-1.5">
              {strengthColors.map((_, index) => <span key={index} aria-hidden="true" className={`h-2.5 rounded-full transition-colors ${index < level ? strengthColors[level - 1] : 'bg-stone-200 dark:bg-stone-700'}`} />)}
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400">Estimated entropy of the generated password. Regenerate after changing settings.</p>
          </section>
        </div>
      </div>
    </div>
  );
}

export function JsonFormatter() {
  const [input, setInput] = useState('{"name":"OrbitBoard","tools":["JSON","JWT"]}'); const [mode, setMode] = useState('format');
  let output = '', error = '';
  try { const parsed = JSON.parse(input); output = mode === 'minify' ? JSON.stringify(parsed) : JSON.stringify(parsed, null, 2); } catch (e) { error = e.message; }

  return (
    <div className="space-y-4">
      <LocalTextFileInput accept=".json,.txt,application/json,text/plain" onLoad={setInput}/>
      <textarea value={input} onChange={e => setInput(e.target.value)} className="w-full h-56 rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 font-mono text-base text-stone-900 dark:text-stone-100 min-h-[44px]" />
      <div className="flex gap-2">
        <button onClick={() => setMode('format')} className="rounded-xl bg-accent-600 text-white px-4 py-2.5 text-sm font-semibold min-h-[44px]">Format</button>
        <button onClick={() => setMode('minify')} className="rounded-xl border border-[var(--orbit-border)] px-4 py-2.5 text-sm font-semibold min-h-[44px]">Minify</button>
      </div>
      {error ? <p className="text-sm text-red-400">Invalid JSON: {error}</p> : (
        <div className="overflow-x-auto no-scrollbar">
          <textarea readOnly value={output} className="w-full h-56 rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 font-mono text-base text-stone-900 dark:text-stone-100" />
          <ExportActions content={output} filename="orbitboard-json.txt" />
        </div>
      )}
    </div>
  );
}

export function JsonToCsv() {
  const [input, setInput] = useState('[{"name":"John Doe","role":"Developer"},{"name":"Mitra","role":"Assistant"}]'); let csv = '', error = '';
  try { const rows = JSON.parse(input); if (!Array.isArray(rows)) throw new Error('JSON must be an array of objects'); const keys = [...new Set(rows.flatMap(r => Object.keys(r)))]; const esc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"'; csv = [keys.map(esc).join(','), ...rows.map(r => keys.map(k => esc(typeof r[k] === 'object' ? JSON.stringify(r[k]) : r[k])).join(','))].join('\n'); } catch (e) { error = e.message; }

  return (
    <div className="space-y-4">
      <LocalTextFileInput accept=".json,.txt,application/json,text/plain" onLoad={setInput}/>
      <textarea value={input} onChange={e => setInput(e.target.value)} className="w-full h-56 rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 font-mono text-base min-h-[44px]" />
      {error ? <p className="text-sm text-red-400">{error}</p> : (
        <div className="overflow-x-auto no-scrollbar space-y-3">
          <textarea readOnly value={csv} className="w-full h-56 rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 font-mono text-base" />
          <ExportActions content={csv} filename="orbitboard-data.csv" />
        </div>
      )}
    </div>
  );
}

function decodeBase64Bytes(input) {
  const raw=input.trim().replace(/^data:[^,]*;base64,/i,'').replace(/\s/g,'').replace(/-/g,'+').replace(/_/g,'/');
  if(!/^[A-Za-z0-9+/]*={0,2}$/.test(raw)||raw.length%4===1||(/=/.test(raw)&&raw.length%4!==0))throw new Error('Invalid Base64 input');
  const bytes=Uint8Array.from(atob(raw.padEnd(Math.ceil(raw.length/4)*4,'=')),c=>c.charCodeAt(0));
  const starts=(...signature)=>signature.every((v,i)=>bytes[i]===v);
  const ascii=(start,end)=>String.fromCharCode(...bytes.slice(start,end));
  let type='application/octet-stream',ext='bin',text=null;
  if(ascii(0,6)==='GIF89a'||ascii(0,6)==='GIF87a'){type='image/gif';ext='gif';}
  else if(starts(137,80,78,71,13,10,26,10)){type='image/png';ext='png';}
  else if(starts(255,216,255)){type='image/jpeg';ext='jpg';}
  else if(ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP'){type='image/webp';ext='webp';}
  else if(ascii(0,5)==='%PDF-'){type='application/pdf';ext='pdf';}
  else if(starts(80,75,3,4)||starts(80,75,5,6)){type='application/zip';ext='zip';}
  else {try{const value=new TextDecoder('utf-8',{fatal:true}).decode(bytes);if(!bytes.some(code => (code < 32 && ![9,10,13].includes(code)) || code === 127)){text=value;type='text/plain';ext='txt';}}catch{/* valid binary, not UTF-8 */}}
  return {bytes,type,ext,text};
}

export function Base64Tool() {
  const [input,setInput]=useState('Hello OrbitBoard'),[mode,setMode]=useState('encode');
  const [file,setFile]=useState(null),[format,setFormat]=useState('raw'),[dragging,setDragging]=useState(false),[status,setStatus]=useState('');
  const picker=useRef(null),sequence=useRef(0);
  const [result,setResult]=useState(null),[error,setError]=useState('');
  function clear(){setResult(null);setError('');setStatus('');}
  function change(value){++sequence.current;setFile(null);setInput(value);clear();}
  async function load(event){
    const selected=event.target.files?.[0];event.target.value='';await loadSelected(selected);
  }
  async function loadSelected(selected){
    if(!selected)return;
    const version=++sequence.current;clear();
    if(selected.size>5*1024*1024){setStatus('Choose a file up to 5 MB.');return;}
    try{
      if(mode==='decode'){const value=await selected.text();if(version!==sequence.current)return;setInput(value.replace(/^\uFEFF/,''));setFile(null);}
      else {setFile(selected);setInput('');setFormat('raw');}
      setStatus('Loaded locally: '+selected.name);
    }catch{if(version===sequence.current)setError('Unable to read file.');}
  }
  async function convert(next){
    const version=++sequence.current;setMode(next);clear();
    try{
      if(next==='decode'){
        if(file)throw new Error('Choose a Base64 text file or paste Base64 to decode.');
        if(!input.trim())throw new Error('Enter Base64 data first.');
        const decoded=decodeBase64Bytes(input);
        setResult({...decoded,blob:new Blob([decoded.bytes],{type:decoded.type}),filename:'orbitboard-decoded.'+decoded.ext});
      }else{
        const bytes=file?new Uint8Array(await file.arrayBuffer()):new TextEncoder().encode(input);
        if(version!==sequence.current)return;
        let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
        const text=btoa(binary);const mime=file&&/^[a-z0-9_.+!-]+\/[a-z0-9_.+!-]+$/i.test(file.type)?file.type:(file?'application/octet-stream':'text/plain');const previewBlob=file&&['image/png','image/jpeg','image/gif','image/webp','image/bmp','image/avif','image/x-icon','image/vnd.microsoft.icon'].includes(mime)?file:null;setResult({text,mime,previewBlob,originalName:file?.name,originalSize:bytes.length,filename:'orbitboard-base64.txt'});
      }
    }catch(e){if(version===sequence.current)setError(e.message||'Conversion failed.');}
  }
  const imageUrl=result?.previewBlob?'data:'+result.mime+';base64,'+result.text:result?.blob&&result.type.startsWith('image/')? 'data:'+result.type+';base64,'+input.trim().replace(/^data:[^,]*;base64,/i,'').replace(/\s/g,'').replace(/-/g,'+').replace(/_/g,'/'):'';
  const renderedOutput=result?.mime?(format==='uri'?'data:'+result.mime+';base64,'+result.text:result.text):result?.text;
  return <div className="space-y-4">
    <div className="flex flex-wrap gap-2">
      <button type="button" aria-pressed={mode==='encode'} onClick={()=>{++sequence.current;setMode('encode');clear();}} className={'rounded-xl px-4 py-3 font-semibold border '+(mode==='encode'?'bg-accent-600 text-white':'border-[var(--orbit-border)]')}>Text / file to Base64</button>
      <button type="button" aria-pressed={mode==='decode'} onClick={()=>{++sequence.current;setMode('decode');setFile(null);clear();}} className={'rounded-xl px-4 py-3 font-semibold border '+(mode==='decode'?'bg-accent-600 text-white':'border-[var(--orbit-border)]')}>Base64 to text / file</button>
    </div>
    <input ref={picker} type="file" aria-label="Upload file" accept={mode==='decode'?'.txt,.base64,text/plain':undefined} onChange={load} className="hidden"/>
    <div onDragOver={e=>{e.preventDefault();setDragging(true);}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);if(e.dataTransfer.files.length!==1){setStatus('Choose one file at a time.');return;}void loadSelected(e.dataTransfer.files[0]);}} className={'rounded-2xl border-2 border-dashed p-8 text-center space-y-3 '+(dragging?'border-blue-600 bg-blue-100 dark:bg-blue-950':'border-blue-300 bg-blue-50 dark:bg-blue-950/30')}>
      <h3 className="text-lg font-bold">{mode==='encode'?'Convert any file to Base64':'Decode a Base64 file'}</h3>
      <p className="text-sm">Drag and drop a file here or browse your device.</p>
      <button type="button" onClick={()=>picker.current?.click()} className="rounded-xl bg-accent-600 text-white px-5 py-3 font-semibold min-h-[44px]">Browse files</button>
      <p className="text-xs">{mode==='encode'?'Images · PDF · Word · Excel · Audio · Video · ZIP · Any binary or text file':'Base64 text files'} · One file up to 5 MB</p>
      {file&&<p className="font-medium break-all">{file.name} · {file.size.toLocaleString()} bytes <button type="button" className="underline ml-2" onClick={()=>change('')}>Remove</button></p>}
      <p role="status" className="text-sm">{status||'Processed locally in your browser.'}</p>
    </div>
    <textarea aria-label="Base64 input" value={input} onChange={e=>change(e.target.value)} placeholder={mode==='decode'?'Paste Base64 data…':'Enter text to encode…'} className="w-full h-40 rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 font-mono text-base"/>
    <button type="button" onClick={()=>convert(mode)} className="rounded-xl bg-accent-600 text-white px-5 py-3 font-semibold min-h-[44px]">{mode==='encode'?'Encode':'Decode'}</button>
    {error&&<p role="alert" className="text-red-600">{error}</p>}
    {result&&<section className="space-y-3" aria-label="Conversion result">
      {result.blob&&<p className="font-semibold">Detected: {result.type} · {result.bytes.length.toLocaleString()} bytes</p>}
      {imageUrl&&<img src={imageUrl} alt="Image preview" className="max-w-full max-h-96 object-contain rounded-xl border"/>}
      {result.mime&&<><p className="text-sm break-all">Original: {result.originalName||"Text"} · {result.originalSize.toLocaleString()} bytes · {result.mime}</p><label className="block text-sm font-medium">Output format<select className="orbit-control block w-full mt-1" value={format} onChange={e=>setFormat(e.target.value)}><option value="raw">Raw Base64</option><option value="uri">Data URI (with MIME type)</option></select></label></>}
      {renderedOutput!==null&&renderedOutput!==undefined&&<textarea aria-label="Conversion output" readOnly value={renderedOutput} className="w-full h-40 rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 font-mono text-base"/>}
      {result.blob&&result.text===null?<div className="flex flex-wrap gap-2"><button type="button" onClick={()=>directDownloadBlob(result.blob,result.filename)} className="rounded-xl bg-accent-600 text-white px-4 py-3 font-semibold">Download .{result.ext}</button><ShareGeneratedFileButton blob={result.blob} filename={result.filename} onStatus={setStatus}/></div>:<ExportActions content={renderedOutput} filename={result.filename}/>}
    </section>}
  </div>;
}

export function JwtDecoder() {
  const [token, setToken] = useState(''); let header = '', payload = '', error = '';
  try { if (token.trim()) { const p = token.split('.'); if (p.length !== 3) throw new Error('A JWT must contain three parts'); const dec = s => { const normalized = s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '='); return JSON.stringify(JSON.parse(decodeURIComponent(escape(atob(normalized)))), null, 2); }; header = dec(p[0]); payload = dec(p[1]); } } catch (e) { error = 'Invalid JWT: ' + e.message; }

  return (
    <div className="space-y-4">
      <textarea value={token} onChange={e => setToken(e.target.value)} placeholder="Paste JWT here" className="w-full h-32 rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 font-mono text-base min-h-[44px]" />
      {error && <p className="text-sm text-red-400">{error}</p>}
      <div className="grid sm:grid-cols-2 gap-4">
        <textarea readOnly value={header} placeholder="Header" className="w-full h-52 rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 font-mono text-base" />
        <textarea readOnly value={payload} placeholder="Payload" className="w-full h-52 rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 font-mono text-base" />
      </div>
    </div>
  );
}

export function UnixTimestamp() {
  const [mode,setMode]=useState('unix');
  const [ts,setTs]=useState(()=>String(Math.floor(Date.now()/1000)));
  const [date,setDate]=useState('');
  const [zone,setZone]=useState('local');
  const [feedback,setFeedback]=useState(null);
  const output=mode==='unix'?unixToUtc(ts):dateToUnix(date,zone);
  const compare=mode==='unix'?utcComparisonPath(output):null;
  const localZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'device time zone';
  const control='orbit-control mt-1 w-full rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100';
  const btn='inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--orbit-border)] px-4 min-h-11 text-sm font-semibold hover:border-accent-500';
  const copy=async()=>{
    try{await navigator.clipboard.writeText(output);setFeedback({output,message:'Copied to clipboard.'});}
    catch{setFeedback({output,message:'Clipboard unavailable. Select and copy the result manually.'});}
  };
  const share=async()=>{
    if(typeof navigator.share!=='function'){await copy();setFeedback(prev=>({output,message:prev?.message==='Copied to clipboard.'?'Sharing is unavailable here. Result copied for pasting into your preferred app.':prev?.message}));return;}
    try{await navigator.share({title:mode==='unix'?'UTC date and time':'Unix timestamp (seconds)',text:output});setFeedback({output,message:'Result passed to your device share menu.'});}
    catch(err){if(err?.name!=='AbortError')setFeedback({output,message:'Unable to share. Use Copy result instead.'});}
  };
  return <div className="space-y-5">
    <fieldset className="space-y-2"><legend className="text-sm font-semibold">What would you like to convert?</legend><div className="grid sm:grid-cols-2 gap-2">
      {[['unix','Unix timestamp → UTC date'],['date','Date and time → Unix timestamp']].map(([id,label])=><button key={id} type="button" aria-pressed={mode===id} onClick={()=>{setMode(id);setFeedback(null);}} className={btn+' '+(mode===id?'bg-accent-50 dark:bg-accent-950 text-accent-700 dark:text-accent-300 border-accent-500':'')}>{label}</button>)}
    </div></fieldset>
    <div className="grid lg:grid-cols-2 gap-5 items-start">
      <div className="space-y-3 min-w-0">
        {mode==='unix'?<>
          <label className="block text-sm font-semibold">Unix timestamp (seconds)<input className={control} inputMode="text" value={ts} onChange={e=>{setTs(e.target.value);setFeedback(null);}} placeholder="1796468346"/></label>
          <p className="text-sm text-stone-600 dark:text-stone-300">Enter whole seconds since 1 January 1970, 00:00 UTC. Negative values represent earlier dates.</p>
          <button type="button" className={btn} onClick={()=>{setTs(String(Math.floor(Date.now()/1000)));setFeedback(null);}}>Use current timestamp</button>
        </>:<>
          <label className="block text-sm font-semibold">Date and time<input type="datetime-local" step="1" value={date} onChange={e=>{setDate(e.target.value);setFeedback(null);}} className={control}/></label>
          <label className="block text-sm font-semibold">Interpret date and time as<select className={control} value={zone} onChange={e=>{setZone(e.target.value);setFeedback(null);}}><option value="local">Device local time ({localZone})</option><option value="UTC">UTC (Coordinated Universal Time)</option></select></label>
          <p className="text-sm text-stone-600 dark:text-stone-300">The selected time zone determines the Unix timestamp. For repeated local times during daylight saving changes, the earlier occurrence is used.</p>
        </>}
      </div>
      <div className="space-y-3 min-w-0">
        {output!==null?<><Result label={mode==='unix'?'UTC date and time (ISO 8601)':'Unix timestamp (seconds)'} value={output} highlight/>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={copy} className={btn}><Copy size={16}/> Copy result</button>
            <button type="button" onClick={share} className={btn}><Share2 size={16}/> Share result</button>
            {compare&&<Link to={compare} className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent-600 text-white px-4 min-h-11 text-sm font-semibold"><Globe size={16}/> Convert UTC to other time zones</Link>}
          </div>
          {mode==='unix'&&!compare&&<p className="text-xs text-stone-600 dark:text-stone-300">This date is outside the supported range of the time zone comparison tool.</p>}
        </>:<div role="status" className="rounded-xl border border-[var(--orbit-border)] p-4 text-sm text-stone-600 dark:text-stone-300">{mode==='unix'?'Enter a valid whole-second Unix timestamp.':'Enter a valid date and time. Nonexistent local times cannot be converted.'}</div>}
        <p role="status" className="text-sm text-stone-600 dark:text-stone-300">{feedback?.output===output?feedback.message:''}</p>
      </div>
    </div>
  </div>;
}

export function UuidGenerator() {
  const [count, setCount] = useState('5'); const [ids, setIds] = useState(() => Array.from({ length: 5 }, () => crypto.randomUUID()));
  return (
    <div className="space-y-4">
      <Field label="Number of UUIDs" value={count} onChange={setCount} />
      <button onClick={() => setIds(Array.from({ length: Math.min(50, Math.max(1, Math.floor(num(count)))) }, () => crypto.randomUUID()))} className="rounded-xl bg-accent-600 text-white px-4 py-2.5 text-sm font-semibold min-h-[44px]">
        Generate UUIDs
      </button>
      <textarea readOnly value={ids.join('\n')} className="w-full h-56 rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 font-mono text-base" />
      <ExportActions content={ids.join('\n')} filename="orbitboard-uuids.txt" />
    </div>
  );
}

export function UrlEncoder() {
  const [input, setInput] = useState('https://orbitboard.in/tools?name=John%20Doe'); const [mode, setMode] = useState('encode'); let output;
  try { output = mode === 'encode' ? encodeURIComponent(input) : decodeURIComponent(input); } catch { output = 'Invalid encoded URL component'; }

  return (
    <div className="space-y-4">
      <LocalTextFileInput accept=".txt,text/plain" onLoad={setInput}/>
      <textarea value={input} onChange={e => setInput(e.target.value)} className="w-full h-40 rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 font-mono text-base min-h-[44px]" />
      <div className="flex gap-2">
        <button onClick={() => setMode('encode')} className="rounded-xl bg-accent-600 text-white px-4 py-2.5 text-sm font-semibold min-h-[44px]">Encode</button>
        <button onClick={() => setMode('decode')} className="rounded-xl border border-[var(--orbit-border)] px-4 py-2.5 text-sm font-semibold min-h-[44px]">Decode</button>
      </div>
      <textarea readOnly value={output} className="w-full h-40 rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 font-mono text-base" />
    </div>
  );
}

export function DiffChecker() {
  const [left, setLeft] = useState(''), [right, setRight] = useState(''), [ignoreWhitespace, setIgnoreWhitespace] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const leftLines = left.split(/\r?\n/), rightLines = right.split(/\r?\n/);
  const max = Math.max(leftLines.length, rightLines.length);
  const normalize = s => ignoreWhitespace ? s.replace(/\s+/g, ' ').trim() : s;
  const rows = Array.from({ length: max }, (_, i) => ({ n: i + 1, left: leftLines[i] ?? '', right: rightLines[i] ?? '', same: i < leftLines.length && i < rightLines.length && normalize(leftLines[i] ?? '') === normalize(rightLines[i] ?? '') }));
  const changedRows = rows.filter(r => !r.same);
  const changed = changedRows.length;
  const visibleRows = showAll ? rows : changedRows;

  return (
    <div className="space-y-5">
      <div className="grid lg:grid-cols-2 gap-4">
        <label className="block"><span className="text-xs font-semibold text-stone-700 dark:text-stone-300">Original Text</span>
          <textarea value={left} onChange={e => setLeft(e.target.value)} placeholder="Paste original text…" className="mt-1.5 w-full h-72 rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 font-mono text-base min-h-[44px]" />
        </label>
        <label className="block"><span className="text-xs font-semibold text-stone-700 dark:text-stone-300">Modified Text</span>
          <textarea value={right} onChange={e => setRight(e.target.value)} placeholder="Paste modified text…" className="mt-1.5 w-full h-72 rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 font-mono text-base min-h-[44px]" />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 dark:text-stone-300 cursor-pointer min-h-[44px]">
          <input type="checkbox" checked={ignoreWhitespace} onChange={e => setIgnoreWhitespace(e.target.checked)} className="w-4 h-4 rounded text-accent-600" /> Ignore whitespace
        </label>
        <Result label="Changed lines" value={String(changed)} highlight />
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 dark:text-stone-300 cursor-pointer min-h-[44px]">
          <input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} className="w-4 h-4 rounded text-accent-600" /> Show all lines
        </label>
      </div>

      <div className="overflow-x-auto no-scrollbar rounded-2xl border border-[var(--orbit-border)]">
        <table className="w-full min-w-[600px] text-left text-xs">
          <thead className="bg-stone-100 dark:bg-stone-900 text-stone-700 dark:text-stone-300 border-b border-[var(--orbit-border)]">
            <tr><th className="p-3 w-16">Line</th><th className="p-3">Original</th><th className="p-3">Modified</th></tr>
          </thead>
          <tbody>
            {visibleRows.length === 0 && <tr><td colSpan={3} className="p-6 text-center text-stone-600 dark:text-stone-300" role="status">{left || right ? 'No differences found.' : 'Paste both texts to compare.'}</td></tr>}
            {visibleRows.map(r => (
              <tr key={r.n} className={r.same ? 'border-t border-[var(--orbit-border)]/50' : 'border-t border-accent-400/30 bg-accent-50/50 dark:bg-accent-950/30'}>
                <td className="p-3 text-stone-400 font-mono">{r.n}</td>
                <td className="p-3 font-mono whitespace-pre-wrap break-all text-stone-800 dark:text-stone-200">{r.left}</td>
                <td className="p-3 font-mono whitespace-pre-wrap break-all text-stone-800 dark:text-stone-200">{r.right}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function JsonToXml() {
  const [input, setInput] = useState('{"name":"John Doe","role":"Developer"}'), [output, setOutput] = useState(''), [error, setError] = useState('');
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const build = (value, key = 'root', depth = 0) => { const pad = '  '.repeat(depth); if (Array.isArray(value)) return value.map(v => build(v, key, depth)).join('\n'); if (value && typeof value === 'object') return `<${key}>\n${Object.entries(value).map(([k, v]) => build(v, k, depth + 1)).join('\n')}\n${pad}</${key}>`; return `<${key}>${esc(value ?? '')}</${key}>`; };
  const convert = () => { try { setOutput('<?xml version="1.0" encoding="UTF-8"?>\n' + build(JSON.parse(input))); setError(''); } catch (e) { setError('Invalid JSON: ' + e.message); setOutput(''); } };

  return (
    <div className="space-y-4">
      <LocalTextFileInput accept=".json,.txt,application/json,text/plain" onLoad={setInput}/>
      <textarea value={input} onChange={e => setInput(e.target.value)} className="w-full h-48 rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 font-mono text-base min-h-[44px]" />
      <button onClick={convert} className="rounded-xl bg-accent-600 text-white px-5 py-3 text-sm font-semibold min-h-[44px]">Convert to XML</button>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {output && (
        <div className="overflow-x-auto no-scrollbar space-y-3">
          <textarea readOnly value={output} className="w-full h-64 rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 font-mono text-base" />
          <ExportActions content={output} filename="orbitboard.xml" />
        </div>
      )}
    </div>
  );
}

export function XmlToJson() {
  const [input, setInput] = useState('<root><name>John Doe</name><role>Developer</role></root>'), [output, setOutput] = useState(''), [error, setError] = useState('');
  const parseNode = node => { if (!node.children.length) return node.textContent ?? ''; const obj = {}; Array.from(node.children).forEach(child => { const value = parseNode(child); obj[child.tagName] === undefined ? obj[child.tagName] = value : obj[child.tagName] = [].concat(obj[child.tagName], value); }); return obj; };
  const convert = () => { try { const doc = new DOMParser().parseFromString(input, 'application/xml'); if (doc.querySelector('parsererror')) throw new Error('Invalid XML'); setOutput(JSON.stringify({ [doc.documentElement.tagName]: parseNode(doc.documentElement) }, null, 2)); setError(''); } catch (e) { setError(e.message); setOutput(''); } };

  return (
    <div className="space-y-4">
      <LocalTextFileInput accept=".xml,.txt,application/xml,text/xml,text/plain" onLoad={setInput}/>
      <textarea value={input} onChange={e => setInput(e.target.value)} className="w-full h-48 rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 font-mono text-base min-h-[44px]" />
      <button onClick={convert} className="rounded-xl bg-accent-600 text-white px-5 py-3 text-sm font-semibold min-h-[44px]">Convert to JSON</button>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {output && (
        <div className="overflow-x-auto no-scrollbar space-y-3">
          <textarea readOnly value={output} className="w-full h-64 rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 font-mono text-base" />
          <ExportActions content={output} filename="orbitboard.json" />
        </div>
      )}
    </div>
  );
}

export function MarkdownToHtml() {
  const [input, setInput] = useState('# Hello OrbitBoard\n\nThis is **bold** and *italic*.'), [output, setOutput] = useState('');
  const inline = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/`(.+?)`/g, '<code>$1</code>');
  const convert = () => {
    const lines = input.split(/\r?\n/), html = []; let list = false;
    for (const line of lines) {
      if (line.startsWith('- ')) { if (!list) { html.push('<ul>'); list = true; } html.push('<li>' + inline(line.slice(2)) + '</li>'); continue; }
      if (list) { html.push('</ul>'); list = false; }
      if (line.startsWith('# ')) html.push('<h1>' + inline(line.slice(2)) + '</h1>');
      else if (line.startsWith('## ')) html.push('<h2>' + inline(line.slice(3)) + '</h2>');
      else if (line.trim()) html.push('<p>' + inline(line) + '</p>');
    }
    if (list) html.push('</ul>'); setOutput(html.join('\n'));
  };

  return (
    <div className="space-y-4">
      <LocalTextFileInput accept=".md,.markdown,.txt,text/plain,text/markdown" onLoad={setInput}/>
      <textarea value={input} onChange={e => setInput(e.target.value)} className="w-full h-56 rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 font-mono text-base min-h-[44px]" />
      <button onClick={convert} className="rounded-xl bg-accent-600 text-white px-5 py-3 text-sm font-semibold min-h-[44px]">Convert to HTML</button>
      {output && (
        <div className="overflow-x-auto no-scrollbar space-y-3">
          <textarea readOnly value={output} className="w-full h-64 rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 font-mono text-base" />
          <ExportActions content={output} filename="orbitboard.html" />
        </div>
      )}
    </div>
  );
}


export function DelimiterTool() {
  const [input,setInput]=useState('');
  const [delimiter,setDelimiter]=useState("','");
  const [mode,setMode]=useState('join');
  const [trim,setTrim]=useState(true);
  const [skipEmpty,setSkipEmpty]=useState(true);
  const [unique,setUnique]=useState(false);
  const [trailing,setTrailing]=useState(true);
  const [prefix,setPrefix]=useState('');
  const [suffix,setSuffix]=useState('');
  const [copied,setCopied]=useState(false);
  const separator=delimiter.replace(/\\n/g,'\n').replace(/\\t/g,'\t').replace(/\\r/g,'\r');
  let values=input ? (mode==='join'?input.split(/\r\n|\n|\r/):separator?input.split(separator):[]) : [];
  if(mode==='split'&&trailing&&input.endsWith(separator)&&separator)values.pop();
  if(trim)values=values.map(value=>value.trim());
  if(skipEmpty)values=values.filter(value=>value!=='');
  if(unique)values=[...new Set(values)];
  const output=!separator||!values.length?'':mode==='join'?prefix+values.join(separator)+(trailing?separator:'')+suffix:values.join('\n');
  const changeMode=next=>{setMode(next);setCopied(false);};
  const copy=async()=>{try{await navigator.clipboard.writeText(output);setCopied(true);}catch{setCopied(false);}};
  return <div className="space-y-5">
    <div className="flex flex-wrap gap-2">
      <button type="button" aria-pressed={mode==='join'} onClick={()=>changeMode('join')} className={'rounded-xl border px-4 py-3 font-semibold '+(mode==='join'?'bg-accent-600 text-white':'border-[var(--orbit-border)]')}>Join lines</button>
      <button type="button" aria-pressed={mode==='split'} onClick={()=>changeMode('split')} className={'rounded-xl border px-4 py-3 font-semibold '+(mode==='split'?'bg-accent-600 text-white':'border-[var(--orbit-border)]')}>Split delimited text</button>
    </div>
    <div className="grid lg:grid-cols-2 gap-5">
      <div className="space-y-3">
        <LocalTextFileInput accept=".txt,.csv,.tsv,.log,text/plain,text/csv" onLoad={value=>{setInput(value);setCopied(false);}}/>
        <label className="block text-sm font-semibold">{mode==='join'?'Input — one value per line':'Input — delimited values'}
          <textarea value={input} onChange={e=>{setInput(e.target.value);setCopied(false);}} placeholder={mode==='join'?'order1\norder2\norder3':"order1','order2','order3','"} className="block mt-2 w-full h-64 rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 font-mono text-sm"/>
        </label>
      </div>
      <div className="space-y-3">
        <label className="block text-sm font-semibold">Delimiter
          <input value={delimiter} onChange={e=>{setDelimiter(e.target.value);setCopied(false);}} className="orbit-control block w-full mt-2 font-mono" placeholder="Enter a delimiter"/>
        </label>
        <div className="flex flex-wrap gap-2">
          {[["','","','"],[",","Comma"],[";","Semicolon"],["|","Pipe"],["\\t","Tab"],["\\n","Newline"]].map(([value,label])=><button type="button" key={value} onClick={()=>{setDelimiter(value);setCopied(false);}} className="rounded-lg border border-[var(--orbit-border)] px-3 py-2 text-sm">{label}</button>)}
        </div>
        {!separator&&<p role="alert" className="text-sm text-red-600">Enter a non-empty delimiter.</p>}
        <div className="grid sm:grid-cols-2 gap-2 text-sm">
          {[[trim,setTrim,'Trim whitespace'],[skipEmpty,setSkipEmpty,'Skip blank values'],[unique,setUnique,'Remove duplicates'],[trailing,setTrailing,mode==='join'?'Append trailing delimiter':'Ignore trailing delimiter']].map(([checked,setter,label])=><label key={label} className="flex items-center gap-2"><input type="checkbox" checked={checked} onChange={e=>{setter(e.target.checked);setCopied(false);}}/>{label}</label>)}
        </div>
        {mode==='join'&&<div className="grid grid-cols-2 gap-2">
          <label className="text-sm">Output prefix<input className="orbit-control block w-full" value={prefix} onChange={e=>{setPrefix(e.target.value);setCopied(false);}}/></label>
          <label className="text-sm">Output suffix<input className="orbit-control block w-full" value={suffix} onChange={e=>{setSuffix(e.target.value);setCopied(false);}}/></label>
        </div>}
        {mode==='join'&&<button type="button" onClick={()=>{setDelimiter("','");setPrefix("'");setSuffix("'");setTrailing(false);setCopied(false);}} className="rounded-lg border border-[var(--orbit-border)] px-3 py-2 text-sm font-semibold">Quoted list preset</button>}
        <p className="text-xs text-stone-600 dark:text-stone-300">Literal delimiters, with \n and \t escape support. This does not parse quoted CSV or escape SQL values; use parameterized queries for untrusted data.</p>
      </div>
    </div>
    <section className="space-y-3">
      <div className="flex justify-between items-center"><h3 className="font-semibold">Output</h3><span className="text-sm">{values.length.toLocaleString()} values</span></div>
      <textarea aria-label="Delimiter output" readOnly value={output} className="w-full h-48 rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-900 p-4 font-mono text-sm"/>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!output} onClick={copy} className="rounded-xl bg-accent-600 text-white px-4 py-3 font-semibold disabled:opacity-50">{copied?'Copied!':'Copy result'}</button>
        <button type="button" disabled={!output} onClick={()=>directDownloadBlob(new Blob([output],{type:'text/plain;charset=utf-8'}),'orbitboard-delimited.txt')} className="rounded-xl border border-[var(--orbit-border)] px-4 py-3 font-semibold disabled:opacity-50">Download .txt</button>
        <button type="button" disabled={!output} onClick={()=>{setInput(output);setMode(mode==='join'?'split':'join');setCopied(false);}} className="rounded-xl border border-[var(--orbit-border)] px-4 py-3 font-semibold disabled:opacity-50">Use output as input</button>
      </div>
      <p className="text-xs">All values stay in your browser. No server upload.</p>
    </section>
  </div>;
}
