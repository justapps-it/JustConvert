// Generic tools that work on any file at all.
import { gzipSync, zipSync } from 'fflate';
import { mimeFor } from '../core/formats';
import type { ConvertRequest, FileData } from '../core/types';
import { textFile } from './util';

function base64(data: Uint8Array): string {
  let s = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < data.length; i += CHUNK) s += String.fromCharCode(...data.subarray(i, i + CHUNK));
  return btoa(s);
}

function hexdump(data: Uint8Array): string {
  const lines: string[] = [];
  for (let off = 0; off < data.length; off += 16) {
    const row = data.subarray(off, off + 16);
    const hex = Array.from(row, (b) => b.toString(16).padStart(2, '0'));
    const left = hex.slice(0, 8).join(' ');
    const right = hex.slice(8).join(' ');
    const ascii = Array.from(row, (b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.')).join('');
    lines.push(`${off.toString(16).padStart(8, '0')}  ${left.padEnd(23)}  ${right.padEnd(23)}  |${ascii}|`);
  }
  return lines.join('\n') + '\n';
}

export async function convert({ file, from, to }: ConvertRequest): Promise<FileData[]> {
  switch (to) {
    case 'zip':
      return [{ name: `${file.name}.zip`, data: zipSync({ [file.name]: file.data }, { level: 6 }) }];
    case 'gz':
      return [{ name: `${file.name}.gz`, data: gzipSync(file.data, { level: 6 }) }];
    case 'base64':
      return [textFile(`${file.name}.b64`, base64(file.data))];
    case 'hexdump':
      return [textFile(`${file.name}.hex.txt`, hexdump(file.data))];
    case 'dataurl':
      return [textFile(`${file.name}.dataurl.txt`, `data:${mimeFor(from)};base64,${base64(file.data)}`)];
    default:
      throw new Error(`Unsupported target ${to}`);
  }
}
