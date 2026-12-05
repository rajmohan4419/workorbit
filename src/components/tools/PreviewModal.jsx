import { retainDownload, savedDownload, clearSavedDownloads, MAX_SAVED_BYTES } from '../../lib/feedback/downloadHistory';
import { SOCIAL_IMAGE_DESTINATIONS } from '../../lib/socialImageDestinations';
import { copyGeneratedImage, clipboardImageLabel } from '../../lib/copyGeneratedImage';
import ShareGeneratedFileButton from './ShareGeneratedFileButton';
import { useTaskFeedback } from '../../lib/feedback/useTaskFeedback';
import { createFeedbackTask, previewReadyLabel, getFeedbackSnapshot, clearNotificationHistory } from '../../lib/feedback/taskFeedback';
import { unlockSound } from '../../lib/feedback/sound';
import { useState, useEffect, useRef, useCallback } from 'react';
import { Download, X, ZoomIn, ZoomOut, Eye, FileText, Copy, Share2, ExternalLink } from 'lucide-react';
import { directDownloadBlob } from '../../lib/toolFormat';
import { documentFormat, isMeteredDocument } from '../../lib/monetization/documentFormat';
import { authorizeDocumentDownload } from '../../lib/monetization/downloads';
import { useAccountSession } from '../../lib/monetization/useAccountSession';
import { DownloadAccountForm } from '../monetization/DownloadAccountForm';
import { OverlayPortal } from './OverlayPortal';

/**
 * PreviewModal — shows a preview of a blob before the user downloads it.
 *
 * Props:
 *   blob      {Blob}     — the file to preview
 *   filename  {string}   — suggested download filename
 *   mimeType  {string}   — MIME type (falls back to blob.type)
 *   onConfirm {Function} — called when the user confirms the download
 *   onCancel  {Function} — called when the user dismisses the modal
 *   isOpen    {boolean}  — controls visibility
 */
export function PreviewModal({ blob, filename, mimeType, onConfirm, onCancel, isOpen, busy = false, error = '', queueLength = 1, keepFile = false, onKeepFile, isSaved = false }) {
  const [objectUrl, setObjectUrl] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [textContent, setTextContent] = useState(null);
  const overlayRef = useRef(null);
  const [actionFeedback, setActionFeedback] = useState({blob:null,message:''});
  const [copyBusy, setCopyBusy] = useState(false);
  const [socialBlob,setSocialBlob] = useState(null);
  const metered = isMeteredDocument(filename, mimeType || blob?.type);
  const report = message => setActionFeedback({blob,message});
  const copyFormat = clipboardImageLabel(blob?.type);
  const copyImage = async () => {
    if (metered || copyBusy || !blob) return;
    setCopyBusy(true);
    try {
      const outcome = await copyGeneratedImage(blob);
      report(outcome === 'copied' ? (blob.type === 'image/gif' && copyFormat === 'PNG' ? 'Still image copied as PNG. Download the GIF to preserve animation.' : 'Image copied to clipboard as '+copyFormat+'. The receiving app may change its format.') : 'Image clipboard is unavailable here. Download the image and attach it manually.');
    } finally { setCopyBusy(false); }
  };

  const effectiveMime = mimeType || blob?.type || '';
  const isImage = effectiveMime.startsWith('image/');
  const isPdf = effectiveMime === 'application/pdf';
  const isText =
    effectiveMime.startsWith('text/') ||
    ['application/json', 'text/csv', 'text/plain'].includes(effectiveMime);

  // Create / revoke the object URL when the modal opens or closes.
  useEffect(() => {
    if (!blob || !isOpen) return;

    let active = true;
    const url = URL.createObjectURL(blob);

    Promise.resolve().then(() => {
      if (active) {
        setObjectUrl(url);
      }
    });

    if (isText) {
      const reader = new FileReader();
      reader.onload = (e) => {
        if (active) setTextContent(e.target.result ?? '');
      };
      reader.readAsText(blob);
    }

    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [blob, isOpen, isText]);

  // Close on Escape.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) onCancel?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onCancel, busy]);

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement;
    const panel = overlayRef.current;
    panel?.querySelector('button')?.focus();
    const trap = event => {
      if (event.key !== 'Tab') return;
      const buttons = [...panel.querySelectorAll('button, a[href], input, [tabindex="0"]')].filter(element => !element.disabled);
      const first = buttons[0], last = buttons.at(-1);
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    panel?.addEventListener('keydown', trap);
    return () => { panel?.removeEventListener('keydown', trap); if (previous?.isConnected) previous.focus(); };
  }, [isOpen]);

  if (!isOpen) return null;

  const fileSizeLabel = blob
    ? blob.size < 1024
      ? `${blob.size} B`
      : blob.size < 1024 * 1024
        ? `${(blob.size / 1024).toFixed(1)} KB`
        : `${(blob.size / (1024 * 1024)).toFixed(2)} MB`
    : '';

  return (
    <OverlayPortal>
      {/* Backdrop */}
      <div
        ref={overlayRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Preview ${filename}`}
        onClick={(e) => { if (e.target === overlayRef.current && !busy) onCancel?.(); }}
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in duration-200"
      >
        {/* Modal card */}
        <div className="relative w-full max-w-4xl max-h-[90vh] bg-[var(--orbit-surface,#fff)] rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-[var(--orbit-border,#e5e7eb)] modal-elastic-enter will-change-transform">

          {/* ── Header ── */}
          <div className="flex items-center gap-3 px-5 py-3 border-b border-[var(--orbit-border,#e5e7eb)] shrink-0">
            <Eye className="w-4 h-4 text-indigo-500 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-stone-800 truncate" title={filename}>{filename}</p>
              {fileSizeLabel && (
                <p className="text-xs text-stone-400">{fileSizeLabel}</p>
              )}
            </div>

            {/* Zoom controls for images */}
            {isImage && (
              <div className="flex items-center gap-1 mr-2">
                <button
                  onClick={() => setZoom((z) => Math.max(0.25, +(z - 0.25).toFixed(2)))}
                  aria-label="Zoom out"
                  className="p-1 rounded-lg hover:bg-stone-100 text-stone-500 transition-colors"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs text-stone-500 w-10 text-center select-none">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  onClick={() => setZoom((z) => Math.min(4, +(z + 0.25).toFixed(2)))}
                  aria-label="Zoom in"
                  className="p-1 rounded-lg hover:bg-stone-100 text-stone-500 transition-colors"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              disabled={busy}
              onClick={onCancel}
              aria-label="Close preview"
              className="p-1 rounded-lg hover:bg-stone-100 text-stone-400 hover:text-stone-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* ── Preview area ── */}
          <div className="flex-1 overflow-auto flex items-center justify-center bg-stone-50 min-h-0">
            {isImage && objectUrl && (
              <div className="p-4" style={{ transform: `scale(${zoom})`, transformOrigin: 'center top', transition: 'transform 0.15s ease' }}>
                <img
                  src={objectUrl}
                  alt={filename}
                  className="max-w-full max-h-[60vh] object-contain rounded-lg shadow"
                />
              </div>
            )}

            {isPdf && objectUrl && (
              <iframe
                src={objectUrl}
                title={filename}
                className="w-full h-[60vh] border-0"
              />
            )}

            {isText && (
              <pre className="w-full h-[60vh] overflow-auto p-5 text-xs font-mono text-stone-700 whitespace-pre-wrap break-words bg-stone-50">
                {textContent ?? 'Loading…'}
              </pre>
            )}

            {!isImage && !isPdf && !isText && (
              <div className="flex flex-col items-center gap-3 py-16 text-stone-400">
                <FileText className="w-14 h-14" />
                <p className="text-sm font-medium">{filename}</p>
                <p className="text-xs">{fileSizeLabel} · {effectiveMime || 'unknown type'}</p>
                <p className="text-xs text-stone-300">No preview available for this file type.</p>
              </div>
            )}
          </div>

          {/* ── Footer ── */}
          {isMeteredDocument(filename, mimeType) && documentFormat(filename, mimeType || '') === 'pdf' && <p className="px-5 py-2 text-sm text-stone-600">This PDF download uses 1 credit (₹0.25). <a href="/account#pdf-topup" target="_blank" rel="noreferrer" className="text-indigo-700 underline">View balance / top up ↗</a></p>}
          {isSaved && <p className="px-5 py-2 text-sm font-medium">Downloading a saved copy.{metered && documentFormat(filename,effectiveMime)==='pdf'?' Confirming uses one new PDF credit (₹0.25).':''}</p>}
          {!isSaved && onKeepFile && blob?.size<=MAX_SAVED_BYTES && <label className="flex items-start gap-2 px-5 py-2 text-sm"><input type="checkbox" className="mt-1" checked={keepFile} disabled={busy} onChange={e=>onKeepFile(e.target.checked)}/><span>Keep a copy in this tab for re-download <span className="block text-xs text-stone-600 dark:text-stone-300">Optional. Removed when this page reloads, closes or the account changes. Do not retain sensitive files on shared devices.</span></span></label>}
          {error && <p role="alert" className="px-5 py-2 text-sm text-red-700">{error}</p>}
          {queueLength > 1 && <p className="px-5 py-2 text-xs text-stone-600">{queueLength} files queued. Each confirmed PDF/XLSX file counts as one download.</p>}
          <div className="shrink-0 border-t border-[var(--orbit-border,#e5e7eb)] bg-[var(--orbit-surface,#fff)] px-4 sm:px-5 py-3 space-y-2">
          <div className="flex flex-wrap items-center justify-end gap-2">
            {isImage && !metered && <button type="button" onClick={copyImage} disabled={busy || copyBusy} className="inline-flex items-center justify-center gap-2 min-h-11 rounded-xl border border-[var(--orbit-border)] px-4 text-sm font-semibold hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50"><Copy size={16} aria-hidden="true"/>{copyBusy ? "Copying…" : "Copy image ("+copyFormat+")"}</button>}
            {isImage && !metered && <button type="button" aria-expanded={socialBlob===blob} aria-controls="preview-social-destinations" disabled={busy||copyBusy} onClick={()=>setSocialBlob(current=>current===blob?null:blob)} className="inline-flex items-center justify-center gap-2 min-h-11 rounded-xl border border-accent-500 px-4 text-sm font-semibold text-accent-700 dark:text-accent-300 hover:bg-accent-50 dark:hover:bg-accent-950 disabled:opacity-50"><Share2 size={16} aria-hidden="true"/> Share to social</button>}
            {!metered && !isImage && <ShareGeneratedFileButton key={objectUrl || filename} blob={blob} filename={filename} disabled={busy || copyBusy} onStatus={report} label="Share file" />}
            <button
              disabled={busy}
              onClick={onCancel}
              className="min-h-11 px-4 py-2 text-sm font-medium text-stone-600 hover:text-stone-800 hover:bg-stone-100 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              disabled={busy}
              onClick={onConfirm}
              className="orbit-feedback-button min-h-11 inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-5 py-2 rounded-xl transition-colors shadow"
            >
              <Download className="w-4 h-4" />
              {busy ? 'Downloading…' : 'Download'}
            </button>
          </div>
          {isImage && !metered && blob?.type!=='image/png' && <p className="text-xs text-stone-600 dark:text-stone-300">{copyFormat==='PNG'?'Your browser copies this image as PNG. Download or share the original file to preserve its format.':'Copy uses '+copyFormat+'; the receiving app may change the format. Download preserves the original file.'}</p>}
          {isImage && !metered && socialBlob===blob && <section id="preview-social-destinations" aria-label="Social sharing options" className="rounded-xl border border-[var(--orbit-border)] p-3 space-y-2 max-h-[32vh] overflow-auto">
            <p className="text-sm font-semibold">Choose where to share</p>
            <p className="text-xs text-stone-600 dark:text-stone-300">{effectiveMime==='image/gif'?'Download the animated GIF and attach it in your chosen app. Copy image only copies a still frame when PNG is used.':'Copy the image, then open your chosen platform and paste it where supported, or download and attach the original file.'} No image is uploaded by OrbitBoard.</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {SOCIAL_IMAGE_DESTINATIONS.map(platform=><a key={platform.name} href={platform.url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg border border-[var(--orbit-border)] px-2 py-2 text-xs font-semibold hover:bg-stone-100 dark:hover:bg-stone-800" aria-label={'Open '+platform.name+' in a new tab'}><span aria-hidden="true" style={{backgroundColor:platform.color}} className="shrink-0 w-6 h-6 rounded-full inline-flex items-center justify-center text-white text-xs">{platform.mark}</span><span className="flex-1">{platform.name}</span><ExternalLink size={12} className="shrink-0" aria-hidden="true"/></a>)}
            </div>
            <ShareGeneratedFileButton key={objectUrl || filename} blob={blob} filename={filename} disabled={busy||copyBusy} onStatus={report} label="Share via device apps"/>
          </section>}
          <p role="status" className="text-xs text-stone-600 dark:text-stone-300 break-words">{actionFeedback.blob===blob ? actionFeedback.message : ''}</p>
          </div>
        </div>
      </div>
    </OverlayPortal>
  );
}

export function GlobalPreviewModal() {
  const feedback = useTaskFeedback('document');
  const [queue, setQueue] = useState([]);
  const { session, loading } = useAccountSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [authRequired, setAuthRequired] = useState(false);
  const inFlight = useRef(false);
  const data = queue[0];
  const owner = session?.user?.is_anonymous ? null : session?.user?.id || null;
  const ownerRef=useRef(undefined);
  useEffect(()=>{
    if(loading)return;
    if(ownerRef.current!==undefined && ownerRef.current!==owner){
      clearSavedDownloads();
      window.dispatchEvent(new CustomEvent('orbitboard:download-owner-changed',{detail:{previousOwner:ownerRef.current}}));
      if(ownerRef.current!==null)clearNotificationHistory();
      setQueue(items=>items.filter(item=>!item.savedId));
    }
    ownerRef.current=owner;
  },[loading,owner]);

  useEffect(() => {
    const handleEvent = (e) => {
      e.preventDefault();
      const requested=e.detail;
      const stored=requested.savedId ? savedDownload(requested.savedId,ownerRef.current) : null;
      if(requested.savedId && !stored)return;
      if (!getFeedbackSnapshot().tasks.some(task => task.state === 'processing')) {
        const ready = createFeedbackTask('document').begin();
        ready.success(previewReadyLabel(e.detail.filename, e.detail.mimeType || ''));
      }
      const { blob, filename, mimeType, toolSlug } = stored || requested;
      const routeSlug = window.location.pathname.startsWith('/tools/') ? window.location.pathname.split('/')[2] : null;
      setQueue(items => [...items, { blob, filename, mimeType, toolSlug: toolSlug || routeSlug, requestId: crypto.randomUUID(), savedId:stored?.id, savedOwner:stored?.owner, keepFile:false }]);
    };
    window.addEventListener('orbitboard:preview-download', handleEvent);
    return () => window.removeEventListener('orbitboard:preview-download', handleEvent);
  }, []);

  const handleConfirm = async () => {
    if (!data?.blob || inFlight.current) return;
    if(data.savedId && (loading || data.savedOwner!==owner || !savedDownload(data.savedId,owner))) {setError('This saved file is no longer available in this account.');return;}
    unlockSound();
    const task = feedback.begin({ label: 'Starting your download', stage: 'Checking download access' });
    if (!task) return;
    inFlight.current = true; setBusy(true); setError('');
    try {
      if (isMeteredDocument(data.filename, data.mimeType)) {
        await authorizeDocumentDownload({ requestId: data.requestId, format: documentFormat(data.filename, data.mimeType || ''), toolSlug: data.toolSlug, expectedUserId:data.savedId?data.savedOwner:undefined });
      }
      if(data.savedId && ownerRef.current!==data.savedOwner)throw new Error('Account changed. This file is no longer available.');
      task.stage('Starting browser download');
      directDownloadBlob(data.blob, data.filename, null);
      const retained=(data.keepFile||data.savedId) && !loading && ownerRef.current===owner && retainDownload({...data,owner,id:data.savedId||data.requestId});
      task.success(retained?'Download started. Copy saved in this tab.':'Download started.');
      setQueue(items => items.filter(item=>item.requestId!==data.requestId));
      window.dispatchEvent(new CustomEvent('orbitboard:download-recorded'));
      if(data.toolSlug==='ctc-to-inhand' && documentFormat(data.filename,data.mimeType)==='pdf' && ownerRef.current===owner)window.dispatchEvent(new CustomEvent('orbitboard:salary-pdf-authorized',{detail:{blob:data.blob}}));
    } catch (err) {
      task.error('Could not start the download. Your file remains in this tab. Please retry.');
      setError(err.message);
      if (err.code === 'sign_in_required') setAuthRequired(true);
    } finally { inFlight.current = false; setBusy(false); }
  };

  const cancellingSaved = Boolean(data?.savedId);
  const handleCancel = useCallback(() => {
    if (inFlight.current) return;
    const cancelled = createFeedbackTask('document').begin();
    cancelled.cancel(cancellingSaved?'Download cancelled. Your saved copy is still available in this tab.':'Download cancelled. You can generate it again from your inputs.');
    setQueue([]); setError(''); setAuthRequired(false);
  }, [cancellingSaved]);
  if (!data) return null;
  const metered = isMeteredDocument(data.filename, data.mimeType);
  if (metered && (loading || !session || session.user?.is_anonymous || authRequired)) return <DownloadAccountDialog loading={loading} error={error} onCancel={handleCancel} onSignedIn={() => { setAuthRequired(false); setError(''); }} />;

  return (
    <PreviewModal
      isOpen
      blob={data.blob}
      filename={data.filename}
      mimeType={data.mimeType}
      onConfirm={handleConfirm}
      onCancel={handleCancel}
      busy={busy}
      error={error}
      queueLength={queue.length}
      keepFile={data.keepFile}
      isSaved={Boolean(data.savedId)}
      onKeepFile={value=>setQueue(items=>items.map((item,i)=>i===0?{...item,keepFile:value}:item))}
    />
  );
}

function DownloadAccountDialog({ loading, error, onCancel, onSignedIn }) {
  const panel = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    (panel.current.querySelector('input') || panel.current.querySelector('button'))?.focus();
    const key = event => {
      if (event.key === 'Escape') { event.preventDefault(); onCancel(); }
      if (event.key === 'Tab') {
        const fields = [...panel.current.querySelectorAll('input, button, a[href]')].filter(field => !field.disabled);
        const first = fields[0], last = fields.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    const element = panel.current;
    element.addEventListener('keydown', key);
    return () => { element.removeEventListener('keydown', key); document.body.style.overflow = overflow; if (previous?.isConnected) previous.focus(); };
  }, [onCancel]);
  return <OverlayPortal><div ref={panel} className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Account required for document download">
    <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 text-stone-900 shadow-xl">
      <button type="button" onClick={onCancel} aria-label="Close download sign-up" className="float-right min-h-11 px-3">✕</button>
      {loading ? <p role="status">Checking account…</p> : <DownloadAccountForm onSignedIn={onSignedIn} />}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="button" onClick={onCancel} className="mt-4 text-sm underline">Continue using tools without downloading</button>
    </div>
  </div></OverlayPortal>;
}
