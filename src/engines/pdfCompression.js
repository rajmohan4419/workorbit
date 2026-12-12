import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import './pdfRenderer';
import { optimizePdf } from './pdf';

export const PDF_COMPRESSION_LEVELS = [
  { id: 'large', label: 'High quality', scale: 2, quality: 0.85 },
  { id: 'medium', label: 'Medium', scale: 1.5, quality: 0.65 },
  { id: 'small', label: 'Small', scale: 1, quality: 0.45 },
  { id: 'extra-small', label: 'Extra small', scale: 0.7, quality: 0.3 },
  { id: 'minimum', label: 'Minimum', scale: 0.5, quality: 0.2 },
];

export function pdfTargetBytes(value, unit) {
  const n = Number(value);
  if (String(value).trim() === '' || !Number.isFinite(n) || n <= 0 || !['KB','MB'].includes(unit)) return null;
  const bytes = Math.floor(n * (unit === 'MB' ? 1048576 : 1024));
  return Number.isSafeInteger(bytes) && bytes > 0 ? bytes : null;
}

export async function compressPdf(file, { mode = 'medium', targetBytes, onProgress } = {}) {
  if (!file?.size) throw new Error('Choose a PDF.');
  if (mode === 'target' && (!Number.isSafeInteger(targetBytes) || targetBytes < 1)) throw new Error('Enter a valid target size.');
  let best = { blob: file, method: 'original' };
  const optimized = new Blob([await optimizePdf(file)], {type:'application/pdf'});
  if (optimized.size < best.blob.size) best = {blob:optimized, method:'structural'};
  if (mode === 'lossless' || (mode === 'target' && best.blob.size <= targetBytes)) return best;
  const presets = mode === 'target' ? PDF_COMPRESSION_LEVELS : PDF_COMPRESSION_LEVELS.filter(p=>p.id===mode);
  if (!presets.length) throw new Error('Unknown compression level.');
  const pdf = await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;
  try {
    for (let pass=0; pass<presets.length; pass++) {
      const preset = presets[pass], output = await PDFDocument.create();
      for (let index=1; index<=pdf.numPages; index++) {
        const page = await pdf.getPage(index);
        const original = page.getViewport({scale:1});
        const scale = Math.min(preset.scale, 4096/Math.max(original.width,original.height), Math.sqrt(8000000/(original.width*original.height)));
        const viewport = page.getViewport({scale});
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1,Math.ceil(viewport.width));
        canvas.height = Math.max(1,Math.ceil(viewport.height));
        try {
          await page.render({canvasContext:canvas.getContext('2d'), viewport, background:'#ffffff'}).promise;
          const jpeg = await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',preset.quality));
          if (!jpeg) throw new Error('Page encoding failed.');
          const image = await output.embedJpg(await jpeg.arrayBuffer());
          const outPage = output.addPage([original.width,original.height]);
          outPage.drawImage(image,{x:0,y:0,width:original.width,height:original.height});
        } finally { canvas.width=0; canvas.height=0; page.cleanup(); }
        onProgress?.(pass+1,presets.length,index,pdf.numPages);
      }
      const blob = new Blob([await output.save()],{type:'application/pdf'});
      if (blob.size < best.blob.size) best = {blob,method:'rasterized'};
      if (mode==='target' && best.blob.size <= targetBytes) break;
    }
    return best;
  } finally { await pdf.destroy(); }
}
