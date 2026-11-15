// Fast path for common images using the browser's own codecs.
import { mimeFor } from '../core/formats';
import type { ConvertRequest, FileData } from '../core/types';
import { decodeToCanvas } from './image-decode';
import { num, optNum, rename, targetSize } from './util';

export async function convert({ file, from, to, options }: ConvertRequest): Promise<FileData[]> {
  const width = optNum(options.width);
  const height = optNum(options.height);
  const canvas = await decodeToCanvas(file, from, (w, h) => targetSize(w, h, width, height));
  let out = canvas;
  if (to === 'jpg') {
    // JPEG has no alpha: paint a background first.
    out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const ctx = out.getContext('2d')!;
    ctx.fillStyle = String(options.background || '#ffffff');
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(canvas, 0, 0);
  }
  const mime = mimeFor(to);
  const blob = await new Promise<Blob | null>((res) => out.toBlob(res, mime, num(options.quality, 90) / 100));
  if (!blob || blob.type !== mime) throw new Error(`This browser cannot encode ${to.toUpperCase()}`);
  return [{ name: rename(file.name, to), data: new Uint8Array(await blob.arrayBuffer()) }];
}
