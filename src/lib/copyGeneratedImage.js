// Clipboard access stays local; never upload generated images.
export async function copyGeneratedImage(blob, browser = globalThis.navigator) {
  if (!blob?.size || !blob.type.startsWith('image/')) return 'unavailable';
  if (!browser?.clipboard?.write || typeof ClipboardItem === 'undefined') return 'unsupported';
  try {
    // Start clipboard.write during the click; Safari requires user activation.
    const png = blob.type === 'image/png' ? Promise.resolve(blob) : (async () => {
      const url = URL.createObjectURL(blob);
      const image = new Image();
      const canvas = document.createElement('canvas');
      try {
        image.src = url;
        await image.decode();
        if (image.naturalWidth * image.naturalHeight > 32000000) throw new Error('Image too large');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        canvas.getContext('2d').drawImage(image, 0, 0);
        return await new Promise((resolve,reject)=>canvas.toBlob(result=>result?resolve(result):reject(new Error('Encoding failed')),'image/png'));
      } finally { URL.revokeObjectURL(url); canvas.width=0; canvas.height=0; }
    })();
    await browser.clipboard.write([new ClipboardItem({'image/png':png})]);
    return 'copied';
  } catch { return 'failed'; }
}
