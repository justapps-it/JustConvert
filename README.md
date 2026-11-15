# JustConvert

**Convert any file to any format — privately, in your browser.**
An open-source app by [justapps](https://justapps.it) · live at **[convert.justapps.it](https://convert.justapps.it)**

🇮🇹 *Converti qualsiasi file in qualsiasi formato, direttamente nel browser: i file non lasciano mai il tuo dispositivo.*

## Why it's different

- **Nothing is uploaded.** Every conversion runs locally with WebAssembly: FFmpeg, ImageMagick, Pandoc, PDF.js, libarchive, 7-Zip, SheetJS, three.js.
- **Any → any.** Engines form a graph; JustConvert finds the cheapest route, chaining engines when needed (HEIC → JPG → PDF, DOCX → HTML → PDF, XLSX → JSON → YAML…). And every file, even unknown ones, can become ZIP, GZip, Base64, a hex dump or a data URL.
- **170+ formats** across images (incl. HEIC, RAW, PSD, JPEG XL), video, audio, documents, e-books, spreadsheets, data, archives, fonts, 3D models and subtitles.
- **Batch** conversion, ZIP download, PDF merge, per-format options (quality, size, bitrate, trimming, pages, DPI…).
- **Installable PWA**: works offline once engines are cached, accepts files shared from other apps (share target) and opened from the OS (file handler).
- Drag & drop, paste (Ctrl+V), Italian & English, light/dark theme, no cookies.

## Engines

| Engine | Runs in | Formats |
| --- | --- | --- |
| Browser canvas | main | PNG, JPEG, WebP, GIF, BMP, SVG, AVIF, ICO (fast path) |
| [ImageMagick](https://github.com/dlemstra/magick-wasm) | worker | ~45 image formats incl. HEIC, camera RAW, PSD, TIFF, JXL, EXR |
| [FFmpeg](https://github.com/ffmpegwasm/ffmpeg.wasm) | own worker | video, audio, GIF, thumbnails, waveforms |
| [Pandoc](https://github.com/pandoc/pandoc-wasm) | worker | DOCX, ODT, EPUB, PPTX, HTML, Markdown, LaTeX, RTF and 25 more |
| pdfmake / [PDF.js](https://mozilla.github.io/pdf.js/) / [pdf-lib](https://pdf-lib.js.org) | main / worker | HTML → PDF, PDF → images/text, images → PDF, merge |
| [SheetJS](https://sheetjs.com) | worker | XLSX, XLS, ODS, Numbers, CSV… |
| [libarchive.js](https://github.com/nika-begiashvili/libarchivejs), [7-Zip](https://github.com/use-strict/7z-wasm), fflate | main | ZIP, 7z, RAR, TAR(.gz/.bz2/.xz), ISO… |
| [fonteditor-core](https://github.com/kekee000/fonteditor-core) | worker | TTF, OTF, WOFF, WOFF2, EOT |
| [three.js](https://threejs.org) | main | glTF/GLB, OBJ, STL, PLY, FBX, DAE, 3MF, 3DS, AMF, USDZ |
| built-in | worker | JSON/YAML/TOML/XML/CSV, subtitles (SRT/VTT/ASS/SBV/LRC), ASCII art, vectorizing |

## Adding a converter

1. Add any new formats to `src/core/formats.ts`.
2. Register the engine in `src/core/registry.ts` (edges, cost, options, `runtime`). Keep this file free of heavy imports.
3. Implement `convert()` in `src/engines/<name>.ts` (see `src/core/types.ts`).

The graph (`src/core/graph.ts`) picks it up automatically.

## Development

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run build && npm run e2e   # end-to-end tests in Chromium (Playwright)
```

`scripts/prepare-assets.mjs` copies the WebAssembly engines into `public/vendor`, splitting files larger than Cloudflare's 25 MiB limit; `src/core/assets.ts` reassembles and caches them.

## Deploy

Deployed as a Cloudflare Worker with static assets (`wrangler.jsonc`) on `convert.justapps.it`.
GitHub Actions deploys `main` when these repository secrets exist: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
Optional variables: `CF_BEACON_TOKEN` (cookieless Cloudflare Web Analytics), `DONATE_URL`.

```bash
CLOUDFLARE_API_TOKEN=… npm run deploy
```

## License

[GPL-3.0-or-later](LICENSE). Bundled engines keep their own licenses (FFmpeg: GPL; Pandoc: GPL-2.0+; ImageMagick: Apache-2.0; 7-Zip: LGPL with the unRAR restriction; PDF.js, SheetJS: Apache-2.0; three.js, fflate, pdf-lib, pdfmake: MIT; libarchive: BSD).
