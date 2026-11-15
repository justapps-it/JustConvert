// Plain text helpers.
import type { ConvertRequest, FileData } from '../core/types';
import { decodeText, rename, textFile } from './util';

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export async function convert({ file, from, to }: ConvertRequest): Promise<FileData[]> {
  const text = decodeText(file.data);
  if (to === 'html') {
    const title = escape(file.name);
    const body = text
      .split(/\r?\n\s*\r?\n/)
      .map((p) => `<p>${escape(p).replace(/\r?\n/g, '<br>\n')}</p>`)
      .join('\n');
    const html = `<!DOCTYPE html>\n<html><head><meta charset="utf-8"><title>${title}</title>
<style>body{font-family:system-ui,sans-serif;max-width:48rem;margin:2rem auto;padding:0 1rem;line-height:1.5}</style>
</head><body>\n${body}\n</body></html>\n`;
    return [textFile(rename(file.name, 'html'), html)];
  }
  if (to === 'md') return [textFile(rename(file.name, 'md'), text)];
  // Every text-based format is already plain text: normalize to UTF-8.
  return [textFile(from === 'txt' ? file.name : rename(file.name, 'txt'), text)];
}
