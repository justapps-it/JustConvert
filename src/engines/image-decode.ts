// Decodes an image into a canvas on the main thread (supports SVG).
import { mimeFor } from '../core/formats';
import type { FileData } from '../core/types';

export async function decodeToCanvas(
  file: FileData,
  from: string,
  size?: (w: number, h: number) => [number, number],
): Promise<HTMLCanvasElement> {
  const blob = new Blob([file.data as BlobPart], { type: mimeFor(from) });
  let source: CanvasImageSource;
  let w: number;
  let h: number;
  if (from === 'svg') {
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      await img.decode();
      w = img.naturalWidth || 1024;
      h = img.naturalHeight || 1024;
      source = img;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  } else {
    const bmp = await createImageBitmap(blob);
    w = bmp.width;
    h = bmp.height;
    source = bmp;
  }
  const [tw, th] = size ? size(w, h) : [w, h];
  const canvas = document.createElement('canvas');
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, tw, th);
  if ('close' in source) (source as ImageBitmap).close();
  return canvas;
}
