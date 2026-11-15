// Archives via libarchive (WebAssembly) and fflate.
import { Archive, ArchiveCompression, ArchiveFormat } from 'libarchive.js';
import { gunzipSync, unzipSync, zipSync } from 'fflate';
import { baseName, extFor } from '../core/formats';
import { vendorUrl } from '../core/assets';
import type { ConvertRequest, EngineContext, FileData } from '../core/types';

let initialized = false;

interface Entry {
  path: string;
  data: Uint8Array;
}

async function flatten(node: Record<string, unknown>, prefix = ''): Promise<Entry[]> {
  const out: Entry[] = [];
  for (const [name, value] of Object.entries(node)) {
    const path = prefix ? `${prefix}/${name}` : name;
    if (value instanceof File || value instanceof Blob) out.push({ path, data: new Uint8Array(await value.arrayBuffer()) });
    else if (value && typeof value === 'object') out.push(...(await flatten(value as Record<string, unknown>, path)));
  }
  return out;
}

async function extract(file: FileData, from: string): Promise<Entry[]> {
  if (from === 'zip') {
    try {
      const entries = unzipSync(file.data);
      return Object.entries(entries)
        .filter(([p]) => !p.endsWith('/'))
        .map(([path, data]) => ({ path, data }));
    } catch {
      /* zip64 / encrypted: let libarchive try */
    }
  }
  if (from === 'gz') {
    return [{ path: baseName(file.name), data: gunzipSync(file.data) }];
  }
  if (!initialized) {
    Archive.init({ workerUrl: vendorUrl('libarchive/worker-bundle.js') });
    initialized = true;
  }
  const archive = await Archive.open(new File([file.data as BlobPart], file.name));
  const tree = (await archive.extractFiles()) as Record<string, unknown>;
  const entries = await flatten(tree);
  if (!entries.length && (from === 'bz2' || from === 'xz')) throw new Error('Could not decompress this file');
  return entries;
}

const WRITE: Record<string, [ArchiveFormat, ArchiveCompression]> = {
  tar: [ArchiveFormat.USTAR, ArchiveCompression.NONE],
  tgz: [ArchiveFormat.USTAR, ArchiveCompression.GZIP],
  tbz2: [ArchiveFormat.USTAR, ArchiveCompression.BZIP2],
  txz: [ArchiveFormat.USTAR, ArchiveCompression.XZ],
};

// libarchive.js can't write valid 7z files, so 7z uses the real 7-Zip.
async function pack7z(entries: Entry[], ctx: EngineContext): Promise<Uint8Array> {
  const [{ default: SevenZip }, wasmBinary] = await Promise.all([import('7z-wasm'), ctx.asset('7z/7zz.wasm')]);
  const log: string[] = [];
  const sz = await SevenZip({ wasmBinary, print: () => {}, printErr: (s: string) => log.push(s) } as never);
  const exists = (p: string) => {
    try {
      sz.FS.stat(p);
      return true;
    } catch {
      return false;
    }
  };
  sz.FS.mkdir('/in');
  for (const e of entries) {
    const parts = e.path.split('/').filter((p) => p && p !== '..' && p !== '.');
    let dir = '/in';
    for (const p of parts.slice(0, -1)) {
      dir += '/' + p;
      if (!exists(dir)) sz.FS.mkdir(dir);
    }
    sz.FS.writeFile(`${dir}/${parts.at(-1) ?? 'file'}`, e.data);
  }
  sz.FS.chdir('/in');
  sz.callMain(['a', '-t7z', '-mx=5', '-y', '/out.7z', '.']);
  if (!exists('/out.7z')) throw new Error(log.join('\n') || '7-Zip failed');
  return sz.FS.readFile('/out.7z');
}

export async function pack(entries: Entry[], to: string, name: string, ctx: EngineContext): Promise<Uint8Array> {
  if (to === '7z') return pack7z(entries, ctx);
  if (to === 'zip') return zipSync(Object.fromEntries(entries.map((e) => [e.path, e.data])), { level: 6 });
  const spec = WRITE[to];
  if (!spec) throw new Error(`Cannot create ${to} archives`);
  if (!initialized) {
    Archive.init({ workerUrl: vendorUrl('libarchive/worker-bundle.js') });
    initialized = true;
  }
  const out = await Archive.write({
    // The library's typings are wrong: `file` is a File/Blob.
    files: entries.map((e) => ({ file: new File([e.data as BlobPart], e.path.split('/').pop() || 'file'), pathname: e.path })) as never,
    outputFileName: name,
    format: spec[0],
    compression: spec[1],
    passphrase: null,
  });
  return new Uint8Array(await out.arrayBuffer());
}

export async function convert({ file, from, to }: ConvertRequest, ctx: EngineContext): Promise<FileData[]> {
  ctx.progress(null, 'convert');
  const entries = await extract(file, from);
  if (!entries.length) throw new Error('The archive is empty');
  if (to === 'files') {
    return entries.map((e) => ({ name: e.path, data: e.data }));
  }
  const name = `${baseName(file.name)}.${extFor(to)}`;
  return [{ name, data: await pack(entries, to, name, ctx) }];
}

