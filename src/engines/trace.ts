// Raster → SVG vectorization with imagetracerjs.
import ImageTracer from 'imagetracerjs';
import type { ConvertRequest, FileData } from '../core/types';
import { decodeToCanvas } from './image-decode';
import { num, rename, textFile } from './util';

const DETAIL = {
  low: { ltres: 2, qtres: 2, pathomit: 16, blurradius: 2 },
  medium: { ltres: 1, qtres: 1, pathomit: 8, blurradius: 0 },
  high: { ltres: 0.5, qtres: 0.5, pathomit: 2, blurradius: 0 },
};

export async function convert({ file, from, options }: ConvertRequest): Promise<FileData[]> {
  const MAX = 1600;
  const canvas = await decodeToCanvas(file, from, (w, h) => {
    const s = Math.min(1, MAX / Math.max(w, h));
    return [Math.round(w * s), Math.round(h * s)];
  });
  const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  const detail = DETAIL[String(options.detail) as keyof typeof DETAIL] ?? DETAIL.medium;
  // Let the progress UI paint before the synchronous trace.
  await new Promise((r) => setTimeout(r, 30));
  const svg: string = ImageTracer.imagedataToSVG(data, {
    ...detail,
    numberofcolors: num(options.colors, 16),
    strokewidth: 0,
    viewbox: true,
  });
  return [textFile(rename(file.name, 'svg'), svg)];
}
