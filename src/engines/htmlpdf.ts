// HTML → PDF with real, selectable text (pdfmake).
import type { ConvertRequest, FileData } from '../core/types';
import { decodeText, rename } from './util';

export async function convert({ file, options }: ConvertRequest): Promise<FileData[]> {
  const [{ default: pdfMake }, { default: vfs }, { default: htmlToPdfmake }] = await Promise.all([
    import('pdfmake/build/pdfmake'),
    import('pdfmake/build/vfs_fonts'),
    import('html-to-pdfmake'),
  ]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pm = pdfMake as any;
  pm.addVirtualFileSystem(vfs);

  const doc = new DOMParser().parseFromString(decodeText(file.data), 'text/html');
  doc.querySelectorAll('script, style, noscript, iframe, object, embed, video, audio, canvas').forEach((n) => n.remove());
  // pdfmake only embeds PNG/JPEG data URIs.
  doc.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src') ?? '';
    if (!/^data:image\/(png|jpe?g);/i.test(src)) img.replaceWith(doc.createTextNode(img.getAttribute('alt') ?? ''));
    else {
      img.removeAttribute('width');
      img.removeAttribute('height');
      img.setAttribute('style', 'max-width:100%');
    }
  });
  const title = doc.title || file.name;
  const content = htmlToPdfmake(doc.body.innerHTML || '<p></p>', { window, imagesByReference: false, defaultStyles: { a: { color: '#3b5bdb', decoration: 'underline' } } });

  const pdf = pm.createPdf({
    info: { title, creator: 'JustConvert (justapps.it)' },
    pageSize: String(options.pageSize || 'A4'),
    pageMargins: [48, 56, 48, 56],
    content,
    defaultStyle: { fontSize: 11, lineHeight: 1.25 },
    images: {},
  });
  const buf: Uint8Array = await pdf.getBuffer();
  return [{ name: rename(file.name, 'pdf'), data: new Uint8Array(buf) }];
}
