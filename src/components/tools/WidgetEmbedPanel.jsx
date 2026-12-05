import { useState } from 'react';
import { Code2, Copy } from 'lucide-react';
const supported = {emi:'EMI calculator',gst:'GST calculator',percentage:'Percentage calculator','area-converter':'Area converter','temperature-converter':'Temperature converter'};
export default function WidgetEmbedPanel({slug}) {
  const [theme,setTheme]=useState('light'),[accepted,setAccepted]=useState(false),[status,setStatus]=useState('');
  if (!Object.hasOwn(supported,slug)) return null;
  const url='https://orbitboard.in/widgets/index.html?tool='+encodeURIComponent(slug)+'&theme='+theme;
  const height=slug==='emi'?590:slug==='area-converter'?530:480;
  const code='<iframe src="'+url.replaceAll('&','&amp;')+'" title="OrbitBoard '+supported[slug]+'" width="100%" height="'+height+'" loading="lazy" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" style="border:0;max-width:100%"></iframe>';
  const copy=async()=>{try{await navigator.clipboard.writeText(code);setStatus('Embed code copied.');}catch{setStatus('Clipboard unavailable. Select and copy the code manually.');}};
  return <details className="rounded-xl border border-[var(--orbit-border)] p-4">
    <summary className="cursor-pointer font-semibold"><Code2 size={18} className="inline mr-2" aria-hidden="true"/>Get this calculator for your website</summary>
    <div className="mt-4 space-y-4"><p className="text-sm">Embed a free, branded calculator on a website you own or manage. No registration is required for this initial edition.</p>
    <label className="block text-sm font-medium">Widget theme<select value={theme} onChange={e=>{setTheme(e.target.value);setStatus('');}} className="orbit-control block mt-1 rounded-lg border border-[var(--orbit-border)]"><option value="light">Light</option><option value="dark">Dark</option></select></label>
    <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm underline">Open live widget preview</a>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={accepted} onChange={e=>{setAccepted(e.target.checked);setStatus('');}}/> <span>I agree to the <a href="/terms#widgets" target="_blank" rel="noopener noreferrer" className="underline">widget licence and acceptable-use terms</a>.</span></label>
    {accepted&&<><textarea readOnly aria-label="Widget embed code" value={code} rows={5} className="w-full rounded-lg border border-[var(--orbit-border)] p-3 font-mono text-xs"/><button type="button" onClick={copy} className="inline-flex items-center gap-2 rounded-lg bg-accent-600 text-white px-4 min-h-11 text-sm font-semibold"><Copy size={16}/>Copy embed code</button></>}
    <p role="status" className="text-xs">{status}</p></div>
  </details>;
}
