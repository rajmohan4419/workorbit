/**
 * How a source image is placed into a square GIF frame.
 *  - fit:     keep the whole image, with empty bands where the shape doesn't match
 *  - crop:    fill the square and cut away the edges
 *  - stretch: fill the square, distorting the image
 * Returns source and destination rectangles for CanvasRenderingContext2D.drawImage.
 */
export const FIT_MODES = [
  { value: 'fit', label: 'Fit (keep the whole image)' },
  { value: 'crop', label: 'Crop (fill the square)' },
  { value: 'stretch', label: 'Stretch (fill, may distort)' },
];

export const GIF_LIMITS = {
  minFrames: 2,
  maxFrames: 60,
  maxTotalBytes: 40 * 1024 * 1024,
  minSize: 100,
  maxSize: 800,
  minInterval: 0.1,
  maxInterval: 5,
};

export function computeFrameLayout({ srcW, srcH, size, width = size, height = size, mode = 'fit' }) {
  if (![srcW,srcH,width,height].every(n=>Number.isFinite(n)&&n>0)) throw new Error('Invalid frame dimensions.');
  const full = { sx: 0, sy: 0, sw: srcW, sh: srcH };
  if (mode === 'stretch') return { ...full, dx: 0, dy: 0, dw: width, dh: height };
  if (mode === 'crop') {
    const scale = Math.max(width/srcW,height/srcH);
    const sw=width/scale, sh=height/scale;
    return { sx:(srcW-sw)/2, sy:(srcH-sh)/2, sw, sh, dx:0, dy:0, dw:width, dh:height };
  }
  const scale = Math.min(width/srcW,height/srcH);
  const dw=srcW*scale, dh=srcH*scale;
  return {...full,dx:(width-dw)/2,dy:(height-dh)/2,dw,dh};
}

// Share the actual placement geometry with the encoder.
export function drawGifFrame(ctx,image,{width,height,mode='fit'}) {
  const layout=computeFrameLayout({srcW:image.naturalWidth||image.width,srcH:image.naturalHeight||image.height,width,height,mode});
  // GIF encoder produces opaque frames. Use a predictable white background for
  // fit padding and transparent source pixels rather than arbitrary palette index 0.
  ctx.fillStyle='#ffffff';
  ctx.fillRect(0,0,width,height);
  const {sx,sy,sw,sh,dx,dy,dw,dh}=layout;
  ctx.drawImage(image,sx,sy,sw,sh,dx,dy,dw,dh);
  return layout;
}

export function validateGifInputs({ fileCount, totalBytes, size, interval }) {
  const errors = [];
  if (fileCount < GIF_LIMITS.minFrames) errors.push(`Choose at least ${GIF_LIMITS.minFrames} images.`);
  if (fileCount > GIF_LIMITS.maxFrames) errors.push(`Use at most ${GIF_LIMITS.maxFrames} images.`);
  if (totalBytes > GIF_LIMITS.maxTotalBytes) errors.push('The images together are larger than 40 MB. Use smaller or fewer images.');
  if (!(Number.isInteger(size) && size >= GIF_LIMITS.minSize && size <= GIF_LIMITS.maxSize)) errors.push(`Size must be between ${GIF_LIMITS.minSize} and ${GIF_LIMITS.maxSize} pixels.`);
  if (!(interval >= GIF_LIMITS.minInterval && interval <= GIF_LIMITS.maxInterval)) errors.push(`Frame time must be between ${GIF_LIMITS.minInterval} and ${GIF_LIMITS.maxInterval} seconds.`);
  return errors;
}
