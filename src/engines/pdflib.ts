// Images → PDF, and merging PDFs, with pdf-lib.
import { PDFDocument, PageSizes } from 'pdf-lib';
import type { ConvertRequest, FileData } from '../core/types';
import { rename } from './util';

export async function imagesToPdf(images: { data: Uint8Array; format: string }[], pageSize = 'fit'): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setCreator('JustConvert (justapps.it)');
  for (const img of images) {
    const embedded = img.format === 'jpg' ? await pdf.embedJpg(img.data) : await pdf.embedPng(img.data);
    if (pageSize === 'fit') {
      const page = pdf.addPage([embedded.width, embedded.height]);
      page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
    } else {
      const size = pageSize === 'LETTER' ? PageSizes.Letter : PageSizes.A4;
      const [pw, ph] = embedded.width > embedded.height ? [size[1], size[0]] : size;
      const page = pdf.addPage([pw, ph]);
      const margin = 24;
      const s = Math.min((pw - 2 * margin) / embedded.width, (ph - 2 * margin) / embedded.height, 1);
      const w = embedded.width * s;
      const h = embedded.height * s;
      page.drawImage(embedded, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
    }
  }
  return pdf.save();
}

export async function mergePdfs(pdfs: Uint8Array[]): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  out.setCreator('JustConvert (justapps.it)');
  for (const data of pdfs) {
    const src = await PDFDocument.load(data, { ignoreEncryption: true });
    const pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach((p) => out.addPage(p));
  }
  return out.save();
}

export async function convert({ file, from, options }: ConvertRequest): Promise<FileData[]> {
  const data = await imagesToPdf([{ data: file.data, format: from }], String(options.pageSize || 'fit'));
  return [{ name: rename(file.name, 'pdf'), data }];
}
