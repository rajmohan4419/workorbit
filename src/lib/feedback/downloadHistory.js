// In-memory, opt-in history. No localStorage, IndexedDB or server uploads.
export const MAX_SAVED_DOWNLOADS=10;
export const MAX_SAVED_BYTES=50*1024*1024;
const listeners=new Set();
let entries=[];
const publish=()=>listeners.forEach(listener=>listener());
export const subscribeSavedDownloads=listener=>{listeners.add(listener);return()=>listeners.delete(listener);};
export const getSavedDownloads=()=>entries;
export function retainDownload({blob,filename,mimeType,toolSlug,owner,id}) {
  if(!blob?.size||blob.size>MAX_SAVED_BYTES||!id||!filename)return false;
  const existing=entries.find(item=>item.id===id&&item.owner===owner);
  entries=[{id,blob,filename,mimeType,toolSlug,owner,time:Date.now()},...entries.filter(item=>item!==existing&&item.owner===owner)].slice(0,MAX_SAVED_DOWNLOADS);
  let bytes=0;
  entries=entries.filter(item=>{if(bytes+item.blob.size>MAX_SAVED_BYTES)return false;bytes+=item.blob.size;return true;});
  publish();
  return true;
}
export function savedDownload(id,owner) {return entries.find(item=>item.id===id&&item.owner===owner);}
export function removeSavedDownload(id,owner) {entries=entries.filter(item=>item.id!==id||item.owner!==owner);publish();}
export function clearSavedDownloads() {if(entries.length){entries=[];publish();}}
export function reopenSavedDownload(id,owner) {
  const entry=savedDownload(id,owner);
  if(!entry||typeof window==='undefined')return false;
  // Route through the same preview and authorization pipeline. Each new
  // intentional download receives a fresh request ID there.
  return !window.dispatchEvent(new CustomEvent('orbitboard:preview-download',{cancelable:true,detail:{savedId:id,blob:entry.blob,filename:entry.filename,mimeType:entry.mimeType,toolSlug:entry.toolSlug}}));
}
