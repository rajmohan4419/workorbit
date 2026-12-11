import { useRef, useState } from 'react';
import { previewDocument, DEFAULT_HTML_EXAMPLE } from '../../lib/htmlPreview';

import { directDownloadBlob } from '../../lib/toolFormat';

export function HtmlViewer() {
  const [html, setHtml] = useState('');
  const [preview, setPreview] = useState('');

  const fileInput = useRef(null);
  const readVersion = useRef(0);
  const [filename, setFilename] = useState('');
  const [status, setStatus] = useState('');
  const [shareFallback, setShareFallback] = useState(false);

  async function loadFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const version = ++readVersion.current;
    setStatus('');
    if (!/\.(txt|html|htm)$/i.test(file.name) || file.size > 5 * 1024 * 1024) {
      setStatus('Choose a .txt, .html or .htm file up to 5 MB.');
      return;
    }
    try {
      const value = await file.text();
      if (version !== readVersion.current) return;
      updateHtml(value);
      setFilename(file.name);
      setStatus('File loaded locally.');
    } catch {
      if (version === readVersion.current) setStatus('Could not read this file. Please try again.');
    }
  }

  const exportName = 'orbitboard-' + (filename.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^orbitboard-/, '') || 'html-viewer') + '.html';
  function exportHtml() {
    directDownloadBlob(new Blob([preview], { type: 'text/html;charset=utf-8' }), exportName);
    setStatus('HTML download started.');
  }

  async function shareHtml() {
    setStatus('');
    const file = new File([preview], exportName, { type: 'text/html' });
    try {
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: exportName });
        return;
      }
      setShareFallback(true);
    } catch (error) {
      if (error.name !== 'AbortError') setShareFallback(true);
    }
  }

  function updateHtml(value) {
    ++readVersion.current;
    setShareFallback(false);
    setHtml(value);
    setPreview(value.trim() ? previewDocument(value) : '');
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap gap-2">
        <input ref={fileInput} type="file" accept=".txt,.html,.htm,text/plain,text/html" onChange={loadFile} aria-label="Upload HTML or text file" className="hidden" />
        <button type="button" onClick={() => fileInput.current?.click()} className="min-h-[44px] rounded-xl bg-accent-600 px-4 py-2 text-sm font-semibold text-white">Upload file</button>
        <button type="button" disabled={!preview} onClick={exportHtml} className="min-h-[44px] rounded-xl border border-[var(--orbit-border)] px-4 py-2 text-sm font-semibold disabled:opacity-50">Export .html</button>
        <button type="button" disabled={!preview} onClick={shareHtml} className="min-h-[44px] rounded-xl border border-[var(--orbit-border)] px-4 py-2 text-sm font-semibold disabled:opacity-50">Share</button>
        <button
          type="button"
          onClick={() => { updateHtml(DEFAULT_HTML_EXAMPLE); setFilename(''); setStatus(''); }}
          className="min-h-[44px] rounded-xl bg-accent-600 px-4 py-2 text-sm font-semibold text-white hover:bg-accent-500"
        >
          Load example
        </button>
        <button
          type="button"
          onClick={() => { updateHtml(''); setFilename(''); setStatus(''); }}
          disabled={!html}
          className="min-h-[44px] rounded-xl border border-[var(--orbit-border)] px-4 py-2 text-sm font-semibold hover:border-accent-500 disabled:opacity-50"
        >
          Clear
        </button>
      </div>
      {filename && <p className="text-sm break-all">Loaded file: {filename}</p>}
      {status && <p role="status" className="text-sm">{status}</p>}
      {shareFallback && <section className="rounded-xl border border-[var(--orbit-border)] p-3 space-y-2"><p className="text-sm">This browser cannot share HTML files directly. Download the file and attach it to your preferred messaging or email app.</p><button type="button" onClick={exportHtml} className="underline font-semibold">Download HTML to share</button><button type="button" onClick={() => setShareFallback(false)} className="ml-4 underline">Close</button></section>}
      <p id="html-viewer-help" className="text-sm text-stone-600 dark:text-stone-300">
        Upload a .txt, .html or .htm file (up to 5 MB), or edit the source below. Preview and export use sanitized HTML; JavaScript, external assets, and link navigation are disabled. Files are processed locally.
      </p>
      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <label className="block min-w-0 space-y-1.5">
          <span className="block text-sm font-semibold">HTML source</span>
          <textarea
            value={html}
            onChange={(event) => updateHtml(event.target.value)}
            aria-describedby="html-viewer-help"
            placeholder="<h1>Hello, world!</h1>"
            spellCheck={false}
            className="block h-80 w-full resize-y rounded-xl border border-[var(--orbit-border)] bg-white p-3 font-mono text-sm text-stone-900 focus:border-accent-500 dark:bg-stone-900 dark:text-stone-100"
          />
        </label>
        <div className="min-w-0 space-y-1.5" role="region" aria-label="Live HTML preview">
          <h2 className="text-sm font-semibold">Live preview</h2>
          {preview ? (
            <iframe
              title="HTML preview"
              sandbox=""
              srcDoc={preview}
              className="block h-80 w-full rounded-xl border border-[var(--orbit-border)] bg-white"
            />
          ) : (
            <p className="flex h-80 items-center justify-center rounded-xl border border-dashed border-[var(--orbit-border)] p-4 text-center text-sm text-stone-600 dark:text-stone-300">
              Upload a file, enter HTML or load the example to see a preview.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
