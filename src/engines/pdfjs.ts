// PDF → images and text with Mozilla's PDF.js.
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { ConvertRequest, EngineContext, FileData } from '../core/types';
import { num, rename, textFile } from './util';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export function parsePages(spec: string, total: number): number[] {
  const s = spec.trim();
  if (!s) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>();
  for (const part of s.split(',')) {
    const m = part.trim().match(/^(\d+)?\s*(-)?\s*(\d+)?$/);
    if (!m) continue;
    const a = m[1] ? Number(m[1]) : 1;
    const b = m[2] ? (m[3] ? Number(m[3]) : total) : a;
    for (let p = Math.max(1, a); p <= Math.min(total, b); p++) pages.add(p);
  }
  return [...pages].sort((x, y) => x - y);
}

export async function convert({ file, to, options }: ConvertRequest, ctx: EngineContext): Promise<FileData[]> {
  const task = pdfjs.getDocument({ data: file.data.slice() });
  const doc = await task.promise;
  try {
    const pages = parsePages(String(options.pages ?? ''), doc.numPages);
    if (!pages.length) throw new Error('No pages selected');

    if (to === 'txt') {
      const out: string[] = [];
      for (const [i, n] of pages.entries()) {
        ctx.progress(i / pages.length, 'convert');
        const page = await doc.getPage(n);
        const content = await page.getTextContent();
        let text = '';
        for (const item of content.items) {
          if (!('str' in item)) continue;
          text += item.str + (item.hasEOL ? '\n' : '');
        }
        out.push(text.trim());
      }
      return [textFile(rename(file.name, 'txt'), out.join('\n\n\f') + '\n')];
    }

    const scale = num(options.dpi, 150) / 72;
    const mime = to === 'jpg' ? 'image/jpeg' : 'image/png';
    const files: FileData[] = [];
    const digits = String(doc.numPages).length;
    for (const [i, n] of pages.entries()) {
      ctx.progress(i / pages.length, 'convert');
      const page = await doc.getPage(n);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const c2d = canvas.getContext('2d')!;
      c2d.fillStyle = '#fff';
      c2d.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: c2d, viewport }).promise;
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, mime, 0.92));
      if (!blob) throw new Error('Could not render page');
      const suffix = pages.length > 1 || doc.numPages > 1 ? `-p${String(n).padStart(digits, '0')}` : '';
      files.push({ name: rename(file.name, to, suffix), data: new Uint8Array(await blob.arrayBuffer()) });
      canvas.width = canvas.height = 0;
    }
    return files;
  } finally {
    await task.destroy();
  }
}
