import ShareGeneratedFileButton from '../../components/tools/ShareGeneratedFileButton';
import { useEffect, useState, useRef } from 'react';
import { Field } from '../../components/tools/ToolFields';
import { validateGifInputs, FIT_MODES, GIF_LIMITS } from './gifLayout';
import { encodeGifFromImages } from '../../engines/gifEncoder';
import { downloadBlob } from '../../lib/toolFormat';
import { FileUploadWithDrive } from '../../components/tools/FileUploadWithDrive';

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`Could not read ${file.name}`)); };
    img.src = url;
  });
}

function FrameThumbnail({file,mode,index}) {
  const [preview,setPreview]=useState(null);
  useEffect(()=>{
    const url=URL.createObjectURL(file);
    let active=true;
    const img=new Image();
    img.onload=()=>{if(active)setPreview({url,valid:true,width:img.naturalWidth,height:img.naturalHeight});};
    img.onerror=()=>{if(active)setPreview({url,valid:false});};
    img.src=url;
    return ()=>{active=false;URL.revokeObjectURL(url);};
  },[file]);
  return <>
    <div className="aspect-square overflow-hidden rounded-lg border border-[var(--orbit-border)] bg-white">
      {preview?.valid?<img src={preview.url} alt={`Frame ${index+1}: ${file.name}`} className="block w-full h-full" style={{objectFit:mode==='crop'?'cover':mode==='stretch'?'fill':'contain'}}/>:<span className="flex h-full items-center justify-center p-2 text-xs text-stone-500">{preview?'Preview unavailable':'Loading preview…'}</span>}
    </div>
    <p className="text-xs text-stone-500">{preview?.valid?preview.width+' × '+preview.height+' px · ':''}{(file.size/1024).toFixed(1)} KB</p>
  </>;
}

export function GifMaker() {
  const [files, setFiles] = useState([]);
  const nextId=useRef(0);
  const [uploadKey,setUploadKey]=useState(0);
  const invalidate=()=>{setResult(null);setErrors([]);};
  const [size, setSize] = useState('400');
  const [interval, setInterval] = useState('0.5');
  const [mode, setMode] = useState('fit');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState([]);
  const [result, setResult] = useState(null);

  useEffect(() => () => { if (result?.url) URL.revokeObjectURL(result.url); }, [result]);

  const moveFrame = (index, direction) => {
    const next = index + direction;
    if (busy || next < 0 || next >= files.length) return;
    const reordered = [...files];
    [reordered[index], reordered[next]] = [reordered[next], reordered[index]];
    setFiles(reordered); invalidate();
  };
  const generate = async () => {
    const numSize = Number(size);
    const numInterval = Number(interval);
    const totalBytes = files.reduce((s, f) => s + f.file.size, 0);
    const problems = validateGifInputs({ fileCount: files.length, totalBytes, size: numSize, interval: numInterval });
    if (problems.length) { setErrors(problems); return; }

    setBusy(true);
    setErrors([]);
    setResult(null);
    try {
      const images = await Promise.all(files.map(entry=>loadImage(entry.file)));
      const blob = await encodeGifFromImages(images, {
        mode,
        width: numSize,
        height: numSize,
        delayMs: Math.max(20, Math.round(numInterval * 1000)),
      });
      const dataUrl = URL.createObjectURL(blob);
      setResult({ blob, dataUrl, url: dataUrl });
      setBusy(false);
    } catch (err) {
      setBusy(false);
      setErrors([err.message || 'Something went wrong while reading the images.']);
    }
  };

  const download = () => {
    if (!result?.blob) return;
    downloadBlob(result.blob, 'orbitboard-gif-maker.gif', 'gif-maker');
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <FileUploadWithDrive
          key={uploadKey}
          multiple
          label={`Add images for the GIF (2 to ${GIF_LIMITS.maxFrames} images)`}
          accept="image/*"
          onFilesSelect={selected => {
            if (busy||!selected.length) return;
            const additions=selected.map(file=>({id:++nextId.current,file}));
            const combined=[...files,...additions];
            if(combined.length>GIF_LIMITS.maxFrames || combined.reduce((total,entry)=>total+entry.file.size,0)>GIF_LIMITS.maxTotalBytes){
              setErrors(['Use at most '+GIF_LIMITS.maxFrames+' images and 40 MB in total.']);setUploadKey(k=>k+1);return;
            }
            setFiles(combined);invalidate();setUploadKey(k=>k+1);
          }}
        />

        {files.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-stone-600 dark:text-stone-400">
              <span>{files.length} image(s) queued</span>
              <button
                type="button"
                disabled={busy} onClick={() => {setFiles([]);invalidate();setUploadKey(k=>k+1);}}
                className="text-red-500 hover:text-red-600 dark:text-red-400"
              >
                Clear all
              </button>
            </div>
            <p className="text-xs text-stone-500">Frame previews show the selected image placement. Use the arrows to change the animation order.</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
              {files.map(({id,file}, i) => (
                <article key={id} className="min-w-0 rounded-xl border border-[var(--orbit-border)] bg-stone-50 dark:bg-stone-800 p-2 space-y-2">
                  <p className="text-xs font-semibold">Frame {i+1}</p>
                  <FrameThumbnail file={file} mode={mode} index={i}/>
                  <p className="text-xs break-all line-clamp-2" title={file.name}>{file.name}</p>
                  <div className="flex items-center justify-between gap-1">
                    <button type="button" disabled={busy||i===0} aria-label={`Move frame ${i+1} earlier`} onClick={()=>moveFrame(i,-1)} className="min-h-11 min-w-9 rounded-lg border disabled:opacity-30">↑</button>
                    <button type="button" disabled={busy||i===files.length-1} aria-label={`Move frame ${i+1} later`} onClick={()=>moveFrame(i,1)} className="min-h-11 min-w-9 rounded-lg border disabled:opacity-30">↓</button>
                    <button type="button" disabled={busy} aria-label={`Remove frame ${i+1}`} onClick={()=>{setFiles(prev=>prev.filter(entry=>entry.id!==id));invalidate();}} className="min-h-11 min-w-9 rounded-lg border text-red-600 disabled:opacity-30">×</button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>

      <fieldset disabled={busy} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Field label="Frame time (seconds)" value={interval} onChange={v=>{setInterval(v);invalidate();}} />
        <Field label="Size (pixels, square)" value={size} onChange={v=>{setSize(v);invalidate();}} />
        <label className="block sm:col-span-2">
          <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">Image placement</span>
          <select value={mode} onChange={e=>{setMode(e.target.value);invalidate();}}
            className="orbit-control mt-1.5 w-full rounded-xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900">
            {FIT_MODES.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
          <span className="block mt-2 text-xs text-stone-500">{mode==='fit'?'Whole image, white padding if needed.':mode==='crop'?'Fills the frame by cropping the edges.':'Fills the frame by changing image proportions.'}</span>
        </label>
      </fieldset>

      {errors.map(e => (
        <p key={e} role="alert" className="text-sm text-rose-700 dark:text-rose-300">{e}</p>
      ))}

      <button type="button" onClick={generate} disabled={busy || files.length < 2}
        className="w-full px-4 py-3 min-h-[44px] rounded-xl bg-accent-600 text-white text-sm font-semibold hover:bg-accent-700 disabled:opacity-50">
        {busy ? 'Creating GIF…' : 'Create GIF'}
      </button>

      {result && (
        <div className="space-y-3 text-center">
          <img src={result.dataUrl} alt="Your animated GIF preview" className="mx-auto max-w-full rounded-xl border border-[var(--orbit-border)]" />
          <button type="button" onClick={download}
            className="px-5 py-2.5 min-h-[44px] rounded-xl border border-[var(--orbit-border)] text-sm font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800">
            Download GIF
          </button>
          <ShareGeneratedFileButton key={result.url} blob={result.blob} filename="orbitboard-gif-maker.gif" disabled={busy} />
        </div>
      )}
    </div>
  );
}
