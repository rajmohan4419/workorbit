import { useState, useRef } from 'react';
import { CLOUD_STORAGE_PROVIDERS } from '../../lib/cloudStorageProviders';
import { Upload, Link as LinkIcon, Check, AlertCircle, Loader2, X, ExternalLink } from 'lucide-react';

export function FileUploadWithDrive({
  accept = '*/*',
  multiple = false,
  label = 'Select File',
  description = 'Choose files from your device or cloud storage',
  onFileSelect,
  onFilesSelect,
  onClear,
  validateFile,
  disabled = false,
  acceptedTypesLabel,
  className = ''
}) {
  const [mode, setMode] = useState('local'); // 'local' | 'gdrive'
  const [provider, setProvider] = useState('google');
  const selectedProvider = CLOUD_STORAGE_PROVIDERS.find(p => p.id === provider);
  const [driveUrl, setDriveUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedNames, setSelectedNames] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);
  const selectionVersion = useRef(0);
  const [validating,setValidating]=useState(false);

  const acceptSelection = async (files, version=++selectionVersion.current) => {
    if (!files.length || disabled) return false;
    const candidates=multiple?files:files.slice(0,1);
    setValidating(true);
    try {
      if(validateFile) {
        for(const file of candidates) {
          const problem=await validateFile(file);
          if(version!==selectionVersion.current) return false;
          if(problem) {setError(problem);return false;}
        }
      }
      if(version!==selectionVersion.current)return false;
      setError('');
      setSelectedNames(candidates.map(f=>f.name));
      if(multiple&&onFilesSelect)onFilesSelect(candidates);
      else if(onFileSelect)onFileSelect(candidates[0]);
      return true;
    } catch {if(version===selectionVersion.current)setError('Could not validate this file. Please try another file.');return false;}
    finally {if(version===selectionVersion.current)setValidating(false);}
  };

  const handleFileChange = async e => {
    const files=Array.from(e.target.files||[]);
    e.target.value='';
    if(disabled||loading||validating)return;
    await acceptSelection(files);
  };

  const handleDrop = async e => {
    e.preventDefault();
    setIsDragging(false);
    if(disabled||loading||validating)return;
    await acceptSelection(Array.from(e.dataTransfer.files||[]));
  };

  const extractDriveId = (url) => {
    try { const parsed = new URL(url); if (parsed.protocol !== 'https:' || parsed.hostname !== 'drive.google.com' || parsed.username || parsed.password) return null; } catch { return null; }
    const match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
                  url.match(/id=([a-zA-Z0-9_-]+)/) ||
                  url.match(/\/d\/([a-zA-Z0-9_-]+)/);
    return match ? match[1] : null;
  };

  const handleDriveImport = async (e) => {
    e?.preventDefault();
    if(disabled||loading||validating)return;
    if (!driveUrl.trim()) {
      setError('Please enter a Google Drive share link.');
      return;
    }
    const fileId = extractDriveId(driveUrl.trim());
    if (!fileId) {
      setError('Invalid Google Drive URL. Use a link like: https://drive.google.com/file/d/.../view');
      return;
    }

    const version=++selectionVersion.current;
    setLoading(true);
    setError('');

    try {
      // Use direct Google Drive export/download endpoint
      const directUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;
      const response = await fetch(directUrl);
      if (!response.ok) {
        throw new Error('Could not fetch file directly. Use a file already shared with you or download it privately and select it locally.');
      }
      const blob = await response.blob();
      if (!blob.size || /text\/html/i.test(blob.type)) throw new Error('Drive returned a web page instead of a file. Download the file from Drive and choose it locally.');
      const filename = `gdrive-file-${fileId.slice(0, 6)}.${blob.type.split('/')[1] || 'bin'}`;
      const file = new File([blob], filename, { type: blob.type });

      if(version!==selectionVersion.current)return;
      if(await acceptSelection([file],version))setDriveUrl('');
    } catch (err) {
      setError(err.message || 'Direct link import is unavailable. Download the file privately from Drive, then choose it locally.');
    } finally {
      setLoading(false);
    }
  };

  const clearSelection = () => {
    if(disabled)return;
    selectionVersion.current++;
    setValidating(false);
    setSelectedNames([]);
    setError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (onClear) onClear();
    else { if (onFileSelect) onFileSelect(null); if (onFilesSelect) onFilesSelect([]); }
  };

  return (
    <div className={`rounded-2xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 sm:p-5 shadow-xs transition-colors ${className}`}>
      {/* Tab Switcher: Local Upload vs Google Drive */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 border-b border-[var(--orbit-border)] pb-3">
        <div>
          <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100">{label}</h4>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">{description}</p>
        </div>

        <div className="flex items-center p-1 rounded-xl bg-stone-100 dark:bg-stone-800 border border-[var(--orbit-border)]">
          <button
            type="button"
            onClick={() => {setMode('local');setError('');}}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              mode === 'local' 
                ? 'bg-white dark:bg-stone-900 text-accent-700 dark:text-accent-400 shadow-2xs' 
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
            }`}
          >
            <Upload size={13} />
            <span>Local Upload</span>
          </button>

          <button
            type="button"
            onClick={() => {setMode('gdrive');setError('');}}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              mode === 'gdrive' 
                ? 'bg-white dark:bg-stone-900 text-accent-700 dark:text-accent-400 shadow-2xs' 
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
            }`}
          >
            <span className="w-3.5 h-3.5 flex items-center justify-center font-black text-[10px] text-amber-500">▲</span>
            <span>Cloud storage</span>
          </button>
        </div>
      </div>

      {/* Mode 1: Local File Drag & Drop */}
      {mode === 'local' && (
        <div>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => {if(!disabled&&!validating&&!loading)fileInputRef.current?.click();}}
            className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all duration-200 group ${
              isDragging
                ? 'dropzone-active border-accent-500 bg-accent-50/50 dark:bg-accent-950/40 shadow-lg shadow-indigo-500/10'
                : 'border-stone-200 dark:border-stone-700 hover:border-accent-400 dark:hover:border-accent-500 bg-stone-50/50 dark:bg-stone-800/30 hover:bg-accent-50/20'
            }`}
          >
            <div className={`w-12 h-12 mx-auto rounded-2xl bg-accent-50 dark:bg-accent-950/60 text-accent-600 dark:text-accent-400 flex items-center justify-center mb-3 transition-transform duration-200 group-hover:scale-110 ${isDragging ? 'animate-bounce scale-110 text-accent-600' : ''}`}>
              <Upload size={22} />
            </div>
            <p className="text-sm font-bold text-stone-800 dark:text-stone-200">
              Click to browse {multiple ? 'files' : 'a file'} or drag & drop here
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              Supports: {acceptedTypesLabel || (accept === '*/*' ? 'All supported file types' : accept)}
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept={accept}
            disabled={disabled||validating||loading}
            multiple={multiple}
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      )}

      {/* Mode 2: Google Drive Link Import */}
      {mode === 'gdrive' && (
        <div className="space-y-3">
          <label className="block text-sm font-semibold">Cloud storage provider
            <select className="orbit-control block w-full mt-1 rounded-xl border border-[var(--orbit-border)] min-h-11" value={provider} disabled={disabled||loading||validating} onChange={e=>{setProvider(e.target.value);setError('');setDriveUrl('');}}>
              {CLOUD_STORAGE_PROVIDERS.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <div className="rounded-xl border border-[var(--orbit-border)] p-3 space-y-3">
            <p className="text-sm">Open {selectedProvider.name}, download the file you want, then choose it here. If your device exposes cloud folders in its file picker, you can select directly from there.</p>
            <a href={selectedProvider.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 min-h-11 px-4 rounded-xl border border-[var(--orbit-border)] font-semibold text-accent-700 dark:text-accent-400">Open {selectedProvider.name} <ExternalLink size={15}/></a>
            <button type="button" onClick={()=>fileInputRef.current?.click()} disabled={disabled||loading||validating} className="block min-h-11 px-4 rounded-xl bg-accent-600 text-white font-semibold">Choose file from device / cloud folder</button>
            <input ref={fileInputRef} type="file" accept={accept} disabled={disabled||validating||loading} multiple={multiple} onChange={handleFileChange} className="hidden"/>
            <p className="text-xs text-stone-500">No need to make private files public. OrbitBoard does not connect to your storage account.</p>
          </div>
          {provider==='google'&&<details className="rounded-xl border border-[var(--orbit-border)] p-3">
            <summary className="cursor-pointer text-sm font-semibold">Import an already-public Google Drive link (optional)</summary>
            <p className="text-xs text-stone-500 mt-2">For files intentionally shared publicly only. Browser restrictions may prevent import. Never change sensitive file permissions just to use this feature.</p>
            <form onSubmit={handleDriveImport} className="flex flex-col sm:flex-row gap-2 mt-3">
              <div className="relative flex-1 min-w-0">
                <LinkIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"/>
                <input type="url" aria-label="Public Google Drive file link" value={driveUrl} onChange={e=>{setDriveUrl(e.target.value);setError('');}} placeholder="https://drive.google.com/file/d/..." className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[var(--orbit-border)]"/>
              </div>
              <button type="submit" disabled={disabled||loading||validating} className="min-h-11 px-4 rounded-xl bg-accent-600 text-white font-semibold disabled:opacity-50">{loading?<><Loader2 size={14} className="inline animate-spin"/> Importing…</>:'Import public link'}</button>
            </form>
          </details>}
        </div>
      )}

      {/* Selected File Badge */}
      {selectedNames.length > 0 && (
        <div className="mt-3 p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/30 flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300">
          <div className="flex items-center gap-2 truncate">
            <Check size={14} className="shrink-0 text-emerald-600" />
            <span className="font-semibold truncate">
              {selectedNames.length === 1 ? selectedNames[0] : `${selectedNames.length} files selected (${selectedNames.join(', ')})`}
            </span>
          </div>
          <button
            type="button"
            onClick={clearSelection}
            className="p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900 rounded-lg text-emerald-700 dark:text-emerald-300 ml-2 shrink-0"
            title="Clear file"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {validating&&<p role="status" className="mt-2 text-xs text-stone-600 dark:text-stone-300">Checking file format…</p>}
      {/* Error Message */}
      {error && (
        <div role="alert" className="mt-3 p-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 flex items-start gap-2 text-xs text-rose-800 dark:text-rose-300">
          <AlertCircle size={14} className="shrink-0 mt-0.5 text-rose-600" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
export default FileUploadWithDrive;

