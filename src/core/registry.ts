// Metadata for every conversion engine. Engines are loaded lazily, so this
// file must stay free of heavy imports: it is shared by the UI and the worker.
import type { Converter, OptionSpec } from './types';

const w = (s: string) => s.split(' ');

// ---- Images -----------------------------------------------------------------
export const MAGICK_READ = w(
  'png jpg webp gif avif heic jxl bmp tiff ico cur psd xcf tga qoi jp2 dds exr hdr ppm pgm pbm pnm pam pcx sgi sun xpm xbm wbmp fits dpx miff farbfeld dng cr2 nef arw orf rw2 raf pef svg',
);
export const MAGICK_WRITE = w(
  'png jpg webp gif avif jxl bmp tiff ico cur psd tga qoi jp2 dds exr hdr ppm pgm pbm pnm pam pcx sgi sun xpm xbm wbmp fits dpx miff farbfeld',
);
const CANVAS_READ = w('png jpg webp gif bmp svg avif ico');
const CANVAS_WRITE = w('png jpg webp');
const RASTER_SIMPLE = w('png jpg webp bmp gif');

// ---- Audio / video ----------------------------------------------------------
export const VIDEO_RW = w('mp4 webm mkv mov avi wmv flv mpeg ts m4v 3gp ogv');
const VIDEO_R = [...VIDEO_RW, ...w('vob asf f4v rm')];
export const AUDIO_RW = w('mp3 wav ogg opus flac aac m4a wma aiff ac3 mp2 caf au mka');
const AUDIO_R = [...AUDIO_RW, ...w('amr ape wv')];

// ---- Documents --------------------------------------------------------------
export const PANDOC_READ = w(
  'md html docx odt epub rtf rst tex typ adoc org textile wiki dokuwiki jira creole djot muse t2t opml dbk jats fb2 ipynb man pptx bib ris csljson',
);
export const PANDOC_WRITE = w(
  'md html docx odt epub rtf rst tex typ adoc org textile wiki dokuwiki jira djot muse opml dbk jats tei fb2 ipynb man texi icml context ms bbcode xwiki zimwiki revealjs pptx txt',
);

// ---- Spreadsheets & data ----------------------------------------------------
const SHEET_READ = w('xlsx xls xlsb ods fods numbers csv tsv dbf slk dif');
const SHEET_WRITE = w('xlsx xls xlsb ods fods csv tsv html dbf slk dif json');
const DATA_RW = w('json yaml toml xml');

// ---- Archives ---------------------------------------------------------------
const ARCHIVE_READ = w('zip 7z rar tar tgz tbz2 txz gz bz2 xz iso cab cpio xar lha deb');
const ARCHIVE_MULTI_WRITE = w('zip 7z tar tgz tbz2 txz');

const quality: OptionSpec = {
  key: 'quality',
  label: { en: 'Quality', it: 'Qualità' },
  type: 'range',
  default: 90,
  min: 1,
  max: 100,
  step: 1,
  unit: '%',
  to: w('jpg webp avif jxl heic jp2'),
};
const width: OptionSpec = {
  key: 'width',
  label: { en: 'Width (empty = original)', it: 'Larghezza (vuoto = originale)' },
  type: 'number',
  default: '',
  min: 1,
  max: 16384,
  unit: 'px',
};
const height: OptionSpec = {
  key: 'height',
  label: { en: 'Height (empty = proportional)', it: 'Altezza (vuoto = proporzionale)' },
  type: 'number',
  default: '',
  min: 1,
  max: 16384,
  unit: 'px',
};

export const CONVERTERS: Converter[] = [
  {
    id: 'canvas',
    name: 'Browser canvas',
    runtime: 'main',
    cost: 1,
    edges: [{ from: CANVAS_READ, to: CANVAS_WRITE }],
    options: [quality, width, height, {
      key: 'background',
      label: { en: 'Background (for transparency)', it: 'Sfondo (per la trasparenza)' },
      type: 'text',
      default: '#ffffff',
      to: ['jpg'],
    }],
    load: () => import('../engines/canvas'),
  },
  {
    id: 'magick',
    name: 'ImageMagick',
    runtime: 'worker',
    cost: 2,
    downloadMB: 15,
    edges: [{ from: MAGICK_READ, to: MAGICK_WRITE }],
    options: [quality, width, height, {
      key: 'strip',
      label: { en: 'Remove metadata (EXIF, GPS)', it: 'Rimuovi metadati (EXIF, GPS)' },
      type: 'boolean',
      default: false,
    }],
    load: () => import('../engines/magick'),
  },
  {
    id: 'trace',
    name: 'Vectorizer',
    runtime: 'main',
    cost: 3,
    edges: [{ from: RASTER_SIMPLE, to: ['svg'] }],
    options: [{
      key: 'colors',
      label: { en: 'Colors', it: 'Colori' },
      type: 'range',
      default: 16,
      min: 2,
      max: 64,
      step: 1,
    }, {
      key: 'detail',
      label: { en: 'Detail', it: 'Dettaglio' },
      type: 'select',
      default: 'medium',
      choices: [
        { value: 'low', label: { en: 'Low', it: 'Basso' } },
        { value: 'medium', label: { en: 'Medium', it: 'Medio' } },
        { value: 'high', label: { en: 'High', it: 'Alto' } },
      ],
    }],
    load: () => import('../engines/trace'),
  },
  {
    id: 'ascii',
    name: 'ASCII art',
    runtime: 'main',
    cost: 3,
    edges: [{ from: RASTER_SIMPLE, to: ['asciiart'] }],
    options: [{
      key: 'columns',
      label: { en: 'Columns', it: 'Colonne' },
      type: 'range',
      default: 100,
      min: 20,
      max: 300,
      step: 10,
    }],
    load: () => import('../engines/ascii'),
  },
  {
    id: 'ffmpeg',
    name: 'FFmpeg',
    runtime: 'main',
    cost: 3,
    downloadMB: 31,
    edges: [
      { from: VIDEO_R, to: [...VIDEO_RW, ...AUDIO_RW, 'gif'] },
      { from: VIDEO_R, to: w('png jpg webp'), cost: 4 },
      { from: AUDIO_R, to: AUDIO_RW },
      { from: AUDIO_R, to: ['png'], cost: 5 },
      { from: ['gif'], to: w('mp4 webm mkv mov avi') },
      { from: w('png jpg'), to: w('mp4 webm'), cost: 6 },
    ],
    options: [
      {
        key: 'vquality',
        label: { en: 'Video quality', it: 'Qualità video' },
        type: 'select',
        default: 'medium',
        to: [...VIDEO_RW, 'gif'],
        choices: [
          { value: 'high', label: { en: 'High (bigger file)', it: 'Alta (file più grande)' } },
          { value: 'medium', label: { en: 'Balanced', it: 'Bilanciata' } },
          { value: 'low', label: { en: 'Low (smaller file)', it: 'Bassa (file più piccolo)' } },
        ],
      },
      { ...width, to: [...VIDEO_RW, 'gif', 'png', 'jpg', 'webp'] },
      {
        key: 'fps',
        label: { en: 'Frame rate (empty = original)', it: 'Frame rate (vuoto = originale)' },
        type: 'number',
        default: '',
        min: 1,
        max: 120,
        unit: 'fps',
        to: [...VIDEO_RW, 'gif'],
      },
      {
        key: 'start',
        label: { en: 'Start at', it: 'Inizia da' },
        type: 'text',
        default: '',
        hint: { en: 'e.g. 00:01:30 or 90', it: 'es. 00:01:30 oppure 90' },
      },
      {
        key: 'duration',
        label: { en: 'Duration', it: 'Durata' },
        type: 'text',
        default: '',
        hint: { en: 'e.g. 10 (seconds)', it: 'es. 10 (secondi)' },
      },
      {
        key: 'abitrate',
        label: { en: 'Audio bitrate', it: 'Bitrate audio' },
        type: 'select',
        default: 'auto',
        to: w('mp3 ogg opus aac m4a wma ac3 mp2 mp4 webm mkv mov avi wmv flv mpeg ts m4v 3gp ogv mka'),
        choices: [
          { value: 'auto', label: { en: 'Automatic', it: 'Automatico' } },
          ...['64k', '96k', '128k', '192k', '256k', '320k'].map((v) => ({ value: v, label: v })),
        ],
      },
      {
        key: 'mute',
        label: { en: 'Remove audio', it: 'Rimuovi audio' },
        type: 'boolean',
        default: false,
        to: VIDEO_RW,
      },
    ],
    load: () => import('../engines/ffmpeg'),
  },
  {
    id: 'pandoc',
    name: 'Pandoc',
    runtime: 'worker',
    cost: 3,
    downloadMB: 56,
    edges: [{ from: PANDOC_READ, to: PANDOC_WRITE }],
    options: [
      {
        key: 'toc',
        label: { en: 'Table of contents', it: 'Indice' },
        type: 'boolean',
        default: false,
      },
    ],
    load: () => import('../engines/pandoc'),
  },
  {
    id: 'text',
    name: 'Text',
    runtime: 'worker',
    cost: 1,
    edges: [
      { from: ['txt'], to: ['html', 'md'] },
      { from: w('asciiart base64 hexdump dataurl csv tsv json yaml toml xml srt vtt ass sbv lrc svg'), to: ['txt'], cost: 1 },
    ],
    load: () => import('../engines/text'),
  },
  {
    id: 'htmlpdf',
    name: 'PDF writer',
    runtime: 'main',
    cost: 3,
    edges: [{ from: ['html'], to: ['pdf'] }],
    options: [
      {
        key: 'pageSize',
        label: { en: 'Page size', it: 'Formato pagina' },
        type: 'select',
        default: 'A4',
        choices: ['A4', 'A3', 'A5', 'LETTER', 'LEGAL'].map((v) => ({ value: v, label: v })),
      },
    ],
    load: () => import('../engines/htmlpdf'),
  },
  {
    id: 'pdfjs',
    name: 'PDF.js',
    runtime: 'main',
    cost: 2,
    edges: [
      { from: ['pdf'], to: ['png', 'jpg'] },
      { from: ['pdf'], to: ['txt'], cost: 3 },
    ],
    options: [
      {
        key: 'dpi',
        label: { en: 'Resolution', it: 'Risoluzione' },
        type: 'select',
        default: '150',
        to: ['png', 'jpg'],
        choices: ['72', '150', '300', '600'].map((v) => ({ value: v, label: `${v} DPI` })),
      },
      {
        key: 'pages',
        label: { en: 'Pages', it: 'Pagine' },
        type: 'text',
        default: '',
        hint: { en: 'e.g. 1-3,5 (empty = all)', it: 'es. 1-3,5 (vuoto = tutte)' },
      },
    ],
    load: () => import('../engines/pdfjs'),
  },
  {
    id: 'pdflib',
    name: 'PDF builder',
    runtime: 'worker',
    cost: 2,
    // Prefer JPEG pages for photos (much smaller PDFs).
    edges: [{ from: ['jpg'], to: ['pdf'] }, { from: ['png'], to: ['pdf'], cost: 2.5 }],
    options: [
      {
        key: 'pageSize',
        label: { en: 'Page size', it: 'Formato pagina' },
        type: 'select',
        default: 'fit',
        choices: [
          { value: 'fit', label: { en: 'Same as image', it: "Come l'immagine" } },
          { value: 'A4', label: 'A4' },
          { value: 'LETTER', label: 'Letter' },
        ],
      },
    ],
    load: () => import('../engines/pdflib'),
  },
  {
    id: 'sheet',
    name: 'SheetJS',
    runtime: 'worker',
    cost: 2,
    edges: [{ from: SHEET_READ, to: SHEET_WRITE }],
    load: () => import('../engines/sheet'),
  },
  {
    id: 'data',
    name: 'Data',
    runtime: 'worker',
    cost: 1,
    edges: [
      { from: DATA_RW, to: DATA_RW },
      { from: ['csv', 'tsv'], to: ['json'] },
      { from: ['json'], to: ['csv', 'tsv'] },
    ],
    options: [
      {
        key: 'indent',
        label: { en: 'Indentation', it: 'Indentazione' },
        type: 'select',
        default: '2',
        to: ['json', 'xml'],
        choices: [
          { value: '0', label: { en: 'Minified', it: 'Compatto' } },
          { value: '2', label: '2' },
          { value: '4', label: '4' },
        ],
      },
    ],
    load: () => import('../engines/data'),
  },
  {
    id: 'archive',
    name: 'libarchive',
    runtime: 'main',
    cost: 2,
    edges: [
      { from: ARCHIVE_READ, to: [...ARCHIVE_MULTI_WRITE, 'files'] },
    ],
    load: () => import('../engines/archive'),
  },
  {
    id: 'font',
    name: 'Font tools',
    runtime: 'worker',
    cost: 2,
    edges: [{ from: w('ttf otf woff woff2 eot'), to: w('ttf woff woff2 eot') }],
    load: () => import('../engines/font'),
  },
  {
    id: 'model',
    name: 'three.js',
    runtime: 'main',
    cost: 2,
    edges: [{ from: w('glb gltf obj stl ply fbx dae 3mf 3ds amf'), to: w('glb gltf obj stl ply usdz') }],
    load: () => import('../engines/model'),
  },
  {
    id: 'subtitle',
    name: 'Subtitles',
    runtime: 'worker',
    cost: 1,
    edges: [{ from: w('srt vtt ass sbv lrc'), to: w('srt vtt ass sbv lrc') }],
    load: () => import('../engines/subtitle'),
  },
  {
    id: 'binary',
    name: 'Binary tools',
    runtime: 'worker',
    cost: 1,
    // Works on literally any file: this is what makes "any → any" true.
    edges: [{ from: '*', to: w('zip gz base64 hexdump dataurl') }],
    load: () => import('../engines/binary'),
  },
];

export const converterById = new Map(CONVERTERS.map((c) => [c.id, c]));
