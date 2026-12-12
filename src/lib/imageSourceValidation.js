export const IMAGE_CONVERTER_SOURCES = Object.freeze({
  'webp-to-jpg': {name:'WebP',mime:'image/webp',accept:'image/webp,.webp',extensions:['webp']},
  'png-to-jpg': {name:'PNG',mime:'image/png',accept:'image/png,.png',extensions:['png']},
  'jpg-to-png': {name:'JPG / JPEG',mime:'image/jpeg',accept:'image/jpeg,.jpg,.jpeg,.jpe',extensions:['jpg','jpeg','jpe']},
});

export function detectImageSource(bytes) {
  if (bytes.length>=8 && [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)) return 'image/png';
  if (bytes.length>=3 && bytes[0]===255 && bytes[1]===216 && bytes[2]===255) return 'image/jpeg';
  if (bytes.length>=16 && String.fromCharCode(...bytes.slice(0,4))==='RIFF' &&
      String.fromCharCode(...bytes.slice(8,12))==='WEBP' &&
      ['VP8 ','VP8L','VP8X'].includes(String.fromCharCode(...bytes.slice(12,16)))) return 'image/webp';
  return null;
}

// accept is only a picker hint. Validate actual file signatures before accepting
// a selection, regardless of whether it came from the picker, drop or cloud.
export async function validateImageSource(file, source) {
  if (!source || !file || file.size===0) return 'Select a non-empty supported image.';
  const message='This converter only accepts '+source.name+' images. Please select a '+source.name+' file.';
  const mime=String(file.type||'').toLowerCase();
  if (mime && mime!=='application/octet-stream' && mime!==source.mime) return message;
  const extension=String(file.name||'').split('.').pop().toLowerCase();
  if (!source.extensions.includes(extension)) return message;
  try {
    const bytes=new Uint8Array(await file.slice(0,16).arrayBuffer());
    if(detectImageSource(bytes)!==source.mime) return message;
  } catch { return 'Could not read this image. Please choose another file.'; }
  return null;
}
