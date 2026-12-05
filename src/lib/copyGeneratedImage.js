// Clipboard access stays local; never upload generated images.
const FORMATS={'image/jpeg':'JPG','image/png':'PNG','image/webp':'WebP','image/gif':'GIF','image/svg+xml':'SVG'};

export function clipboardImageFormat(mime, Item=globalThis.ClipboardItem) {
  // PNG is the interoperable clipboard image format. Do not assume a browser
  // supports other MIME types just because it supports ClipboardItem.
  if(mime==='image/png') return mime;
  try { if(FORMATS[mime] && Item?.supports?.(mime)) return mime; } catch { /* use PNG */ }
  return 'image/png';
}

export function clipboardImageLabel(mime, Item=globalThis.ClipboardItem) {
  return FORMATS[clipboardImageFormat(mime,Item)] || 'PNG';
}

export async function copyGeneratedImage(blob, browser=globalThis.navigator, Item=globalThis.ClipboardItem) {
  if (!blob?.size || !blob.type.startsWith('image/')) return 'unavailable';
  if (!browser?.clipboard?.write || !Item) return 'unsupported';
  const type=clipboardImageFormat(blob.type,Item);
  try {
    // Start clipboard.write during the click; Safari requires user activation.
    const data=type===blob.type ? Promise.resolve(blob) : (async()=>{
      const url=URL.createObjectURL(blob);
      const image=new Image();
      const canvas=document.createElement('canvas');
      try {
        image.src=url;
        await image.decode();
        if(image.naturalWidth*image.naturalHeight>32000000) throw new Error('Image too large');
        canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
        canvas.getContext('2d').drawImage(image,0,0);
        return await new Promise((resolve,reject)=>canvas.toBlob(result=>result?resolve(result):reject(new Error('Encoding failed')),'image/png'));
      } finally {URL.revokeObjectURL(url);canvas.width=0;canvas.height=0;}
    })();
    // Observe conversion rejection even if a browser rejects the write early.
    data.catch(()=>{});
    await browser.clipboard.write([new Item({[type]:data})]);
    return 'copied';
  } catch {return 'failed';}
}
