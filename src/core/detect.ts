import { formatFromMime, formatFromName, hasFormat } from './formats';

// file-type extension → our format id, where they differ.
const FILE_TYPE_ALIASES: Record<string, string> = {
  jpeg: 'jpg',
  tif: 'tiff',
  heif: 'heic',
  mpg: 'mpeg',
  mts: 'ts',
  m2ts: 'ts',
  aif: 'aiff',
  oga: 'ogg',
  spx: 'ogg',
  xml: 'xml',
  'tar.gz': 'tgz',
  cr3: 'cr2',
  crw: 'cr2',
  nrw: 'nef',
  j2c: 'jp2',
  jpx: 'jp2',
  jpm: 'jp2',
  mj2: 'jp2',
  apng: 'png',
  icns: 'bin',
  ogx: 'ogg',
  m4b: 'm4a',
  m4p: 'm4a',
  f4a: 'm4a',
  f4b: 'm4a',
  f4p: 'f4v',
  ps: 'bin',
  eps: 'bin',
  zst: 'bin',
};

// Containers that file-type reports generically but whose real type is
// better told apart by the file extension.
const GENERIC = new Set(['zip', 'xml', 'cfb', 'ogg', 'mp4', 'gz', 'txt', 'tar', 'svg', 'html']);

function looksLikeText(bytes: Uint8Array): boolean {
  const n = Math.min(bytes.length, 4096);
  if (n === 0) return true;
  let suspicious = 0;
  for (let i = 0; i < n; i++) {
    const b = bytes[i];
    if (b === 0) return false;
    if (b < 7 || (b > 13 && b < 32 && b !== 27)) suspicious++;
  }
  if (suspicious / n > 0.02) return false;
  try {
    // Allow a truncated multi-byte sequence at the end of the sample.
    new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, Math.max(0, n - 4)));
    return true;
  } catch {
    return true; // Latin-1 and friends are still text.
  }
}

function sniffText(text: string): string | undefined {
  const t = text.trimStart().slice(0, 2048);
  if (/^<\?xml[^>]*>\s*<svg/i.test(t) || /^<svg[\s>]/i.test(t)) return 'svg';
  if (/^<!doctype html|^<html[\s>]/i.test(t)) return 'html';
  if (/^<\?xml/.test(t)) return 'xml';
  if (/^[[{]/.test(t)) {
    try {
      JSON.parse(text);
      return 'json';
    } catch {
      /* not JSON */
    }
  }
  if (/^WEBVTT/.test(t)) return 'vtt';
  if (/^\d+\r?\n\d\d:\d\d:\d\d[,.]\d+ --> /.test(t)) return 'srt';
  if (/^\[Script Info\]/i.test(t)) return 'ass';
  if (/^\{\\rtf/.test(t)) return 'rtf';
  if (/^%PDF-/.test(t)) return 'pdf';
  return undefined;
}

export async function detectFormat(name: string, bytes: Uint8Array, mime = ''): Promise<string> {
  const byName = formatFromName(name);
  let byMagic: string | undefined;
  try {
    const { fileTypeFromBuffer } = await import('file-type');
    const ft = await fileTypeFromBuffer(bytes.subarray(0, 64 * 1024));
    if (ft) byMagic = FILE_TYPE_ALIASES[ft.ext] ?? ft.ext;
  } catch {
    /* fall back to name / content */
  }

  if (byMagic && hasFormat(byMagic) && byMagic !== 'bin') {
    // Trust the extension for container formats (docx/xlsx/epub are zips,
    // m4a is mp4, ...) when it agrees on the family.
    if (GENERIC.has(byMagic) && byName && byName !== byMagic) return byName;
    return byMagic;
  }
  if (byName) return byName;
  const byMime = formatFromMime(mime);
  if (byMime) return byMime;
  if (looksLikeText(bytes)) {
    const text = new TextDecoder().decode(bytes.subarray(0, 256 * 1024));
    return sniffText(text) ?? 'txt';
  }
  return 'bin';
}
