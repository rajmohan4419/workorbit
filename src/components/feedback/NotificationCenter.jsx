import { useEffect,useId,useRef,useState,useSyncExternalStore } from 'react';
import { Bell,CheckCircle2,AlertCircle,MinusCircle,Download,Trash2,X } from 'lucide-react';
import { subscribeFeedback,getFeedbackSnapshot,markNotificationsRead,clearNotificationHistory } from '../../lib/feedback/taskFeedback';
import { subscribeSavedDownloads,getSavedDownloads,reopenSavedDownload,removeSavedDownload } from '../../lib/feedback/downloadHistory';
import { isMeteredDocument,documentFormat } from '../../lib/monetization/documentFormat';

export default function NotificationCenter({owner=null,loading=false}) {
  const {history,unread}=useSyncExternalStore(subscribeFeedback,getFeedbackSnapshot,getFeedbackSnapshot);
  const saved=useSyncExternalStore(subscribeSavedDownloads,getSavedDownloads,getSavedDownloads);
  const files=loading?[]:saved.filter(item=>item.owner===owner);
  const [open,setOpen]=useState(false);
  const [tab,setTab]=useState('notifications');
  const [error,setError]=useState('');
  const root=useRef(null),trigger=useRef(null);
  const id=useId();
  useEffect(()=>{
    if(!open)return;
    const outside=e=>{if(!root.current?.contains(e.target))setOpen(false);};
    const key=e=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus();}};
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',key);
    return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key);};
  },[open]);
  const toggle=()=>{if(!open){markNotificationsRead();setError('');}setOpen(v=>!v);};
  const reopen=item=>{
    if(reopenSavedDownload(item.id,owner)){setOpen(false);setError('');}
    else setError('This saved copy is no longer available.');
  };
  return <div ref={root} className="relative shrink-0">
    <button ref={trigger} type="button" aria-label={unread?'Notifications, '+unread+' unread':'Notifications and saved files'} aria-expanded={open} aria-controls={id} onClick={toggle} className="relative flex w-10 h-11 items-center justify-center rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800">
      <Bell size={19}/>{unread>0&&<span className="absolute right-0 top-0 min-w-4 px-1 rounded-full bg-red-700 text-white text-[10px] leading-4" aria-hidden="true">{unread>99?'99+':unread}</span>}
    </button>
    {open&&<section id={id} aria-label="Notification center" className="fixed sm:absolute left-3 right-3 top-[4.25rem] sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 z-50 rounded-xl border border-stone-400 dark:border-stone-500 bg-[var(--orbit-surface)] shadow-2xl p-3 space-y-3">
      <div className="flex items-center justify-between"><h2 className="font-semibold">Activity center</h2><button type="button" aria-label="Close notifications" onClick={()=>{setOpen(false);trigger.current?.focus();}} className="min-h-10 min-w-10 inline-flex items-center justify-center rounded-lg"><X size={18}/></button></div>
      <div className="flex gap-2">
        <button type="button" aria-pressed={tab==='notifications'} onClick={()=>{setTab('notifications');markNotificationsRead();}} className={'flex-1 min-h-11 rounded-lg border text-sm font-medium '+(tab==='notifications'?'border-accent-500 bg-accent-50 text-accent-800 dark:bg-accent-950 dark:text-accent-200':'border-[var(--orbit-border)]')}>Notifications ({history.length})</button>
        <button type="button" aria-pressed={tab==='files'} onClick={()=>setTab('files')} className={'flex-1 min-h-11 rounded-lg border text-sm font-medium '+(tab==='files'?'border-accent-500 bg-accent-50 text-accent-800 dark:bg-accent-950 dark:text-accent-200':'border-[var(--orbit-border)]')}>Saved files ({files.length})</button>
      </div>
      <div className="max-h-[50vh] overflow-y-auto space-y-2">
        {tab==='notifications'?<>
          {history.length>0&&<div className="flex justify-end gap-3"><button type="button" className="text-xs underline min-h-9" onClick={markNotificationsRead}>Mark all read</button><button type="button" className="text-xs underline min-h-9" onClick={clearNotificationHistory}>Clear history</button></div>}
          {history.map(item=>{const Icon=item.state==='error'?AlertCircle:item.state==='cancelled'?MinusCircle:CheckCircle2;return <article key={item.id} className="flex gap-2 rounded-lg border border-[var(--orbit-border)] p-3"><Icon size={18} className={'shrink-0 '+(item.state==='error'?'text-red-700 dark:text-red-400':item.state==='cancelled'?'text-stone-500':'text-green-700 dark:text-green-400')}/><div className="min-w-0"><p className="text-sm break-words">{item.label}</p><p className="text-xs text-stone-600 dark:text-stone-300">{new Date(item.time).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</p></div></article>;})}
          {!history.length&&<p className="p-3 text-sm text-stone-600 dark:text-stone-300">You're all caught up.</p>}
        </>:<>
          <p className="text-xs text-stone-600 dark:text-stone-300">Optional copies kept in this tab only. Up to 10 files / 50 MB. Refreshing, closing or changing accounts removes them.</p>
          {files.map(item=>{const pdf=isMeteredDocument(item.filename,item.mimeType)&&documentFormat(item.filename,item.mimeType||'')==='pdf';return <article key={item.id} className="rounded-lg border border-[var(--orbit-border)] p-3 space-y-2"><p className="text-sm font-medium break-all">{item.filename}</p><p className="text-xs text-stone-600 dark:text-stone-300">{(item.blob.size/1024).toFixed(1)} KB · {pdf?'1 credit (₹0.25) per new download':'No PDF credit charge'}</p><div className="flex items-center gap-2"><button type="button" onClick={()=>reopen(item)} className="flex-1 inline-flex items-center justify-center gap-1 min-h-11 rounded-lg bg-accent-600 text-white px-2 text-sm font-medium"><Download size={15}/>Preview & download again</button><button type="button" aria-label={'Remove '+item.filename} onClick={()=>removeSavedDownload(item.id,owner)} className="min-h-11 min-w-10 rounded-lg border border-[var(--orbit-border)] inline-flex items-center justify-center"><Trash2 size={16}/></button></div></article>;})}
          {!files.length&&<p className="p-3 text-sm text-stone-600 dark:text-stone-300">Select “Keep a copy in this tab” when downloading a file to find it here.</p>}
          {files.length>0&&<button type="button" onClick={()=>files.forEach(item=>removeSavedDownload(item.id,owner))} className="text-xs underline min-h-9">Remove all saved files</button>}
          {error&&<p role="alert" className="text-sm text-red-700 dark:text-red-400">{error}</p>}
        </>}
      </div>
    </section>}
  </div>;
}
