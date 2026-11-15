import { zipSync } from 'fflate';
import { mimeFor } from './core/formats';
import type { FileData } from './core/types';

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function saveFile(file: FileData) {
  saveBlob(new Blob([file.data as BlobPart], { type: file.format ? mimeFor(file.format) : 'application/octet-stream' }), file.name.split('/').pop()!);
}

/** Zips files, keeping folder paths and making names unique. */
export function zipFiles(files: FileData[]): Uint8Array {
  const used = new Set<string>();
  const entries: Record<string, Uint8Array> = {};
  for (const f of files) {
    let name = f.name;
    let n = 1;
    while (used.has(name)) {
      const dot = f.name.lastIndexOf('.');
      name = dot > 0 ? `${f.name.slice(0, dot)} (${n})${f.name.slice(dot)}` : `${f.name} (${n})`;
      n++;
    }
    used.add(name);
    entries[name] = f.data;
  }
  return zipSync(entries, { level: 0 });
}

export function saveAll(files: FileData[], name = 'justconvert.zip') {
  if (files.length === 1) return saveFile(files[0]);
  saveBlob(new Blob([zipFiles(files) as BlobPart], { type: 'application/zip' }), name);
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ['KB', 'MB', 'GB'];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
}
