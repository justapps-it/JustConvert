// Copies the WebAssembly engines from node_modules into public/vendor.
// Cloudflare static assets are limited to 25 MiB per file, so large files
// are split into parts that the browser reassembles (see src/core/assets.ts).
import { mkdirSync, readFileSync, writeFileSync, rmSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nm = (p) => join(root, 'node_modules', p);
const out = join(root, 'public', 'vendor');
const PART = 20 * 1024 * 1024;

const files = [
  ['@ffmpeg/core/dist/esm/ffmpeg-core.js', 'ffmpeg/ffmpeg-core.js'],
  ['@ffmpeg/core/dist/esm/ffmpeg-core.wasm', 'ffmpeg/ffmpeg-core.wasm'],
  ['@imagemagick/magick-wasm/dist/x86/magick.wasm', 'magick/magick.wasm'],
  ['pandoc-wasm/src/pandoc.wasm', 'pandoc/pandoc.wasm'],
  ['libarchive.js/dist/worker-bundle.js', 'libarchive/worker-bundle.js'],
  ['libarchive.js/dist/libarchive.wasm', 'libarchive/libarchive.wasm'],
  ['fonteditor-core/woff2/woff2.wasm', 'woff2/woff2.wasm'],
  ['7z-wasm/7zz.wasm', '7z/7zz.wasm'],
];

const pkgVersion = (name) => JSON.parse(readFileSync(nm(`${name}/package.json`), 'utf8')).version;
const version = ['@ffmpeg/core', '@imagemagick/magick-wasm', 'pandoc-wasm', 'libarchive.js', 'fonteditor-core', '7z-wasm']
  .map(pkgVersion).join('-');

const manifestPath = join(out, 'manifest.json');
if (existsSync(manifestPath)) {
  try {
    const m = JSON.parse(readFileSync(manifestPath, 'utf8'));
    if (m.version === version) { console.log('vendor assets up to date'); process.exit(0); }
  } catch { /* rebuild */ }
}

rmSync(out, { recursive: true, force: true });
const manifest = { version, files: {} };
for (const [src, dest] of files) {
  const data = readFileSync(nm(src));
  const target = join(out, dest);
  mkdirSync(dirname(target), { recursive: true });
  if (data.length > PART) {
    const parts = Math.ceil(data.length / PART);
    for (let i = 0; i < parts; i++) writeFileSync(`${target}.part${i}`, data.subarray(i * PART, (i + 1) * PART));
    manifest.files[dest] = { size: data.length, parts };
  } else {
    writeFileSync(target, data);
    manifest.files[dest] = { size: data.length, parts: 0 };
  }
  console.log(`${dest} ${(statSync(nm(src)).size / 1048576).toFixed(1)} MiB`);
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
