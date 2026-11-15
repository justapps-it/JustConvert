// The catalog of every format JustConvert knows about.
// `id` is the canonical identifier used by the conversion graph; the first
// extension is the one used when naming output files.

export type Category =
  | 'image'
  | 'video'
  | 'audio'
  | 'document'
  | 'ebook'
  | 'spreadsheet'
  | 'presentation'
  | 'data'
  | 'archive'
  | 'font'
  | 'model'
  | 'subtitle'
  | 'text'
  | 'other';

export interface Format {
  id: string;
  name: string;
  exts: string[];
  mimes: string[];
  category: Category;
}

type Row = [id: string, name: string, exts: string, mimes?: string];

const table: Record<Category, Row[]> = {
  image: [
    ['png', 'PNG', 'png', 'image/png'],
    ['jpg', 'JPEG', 'jpg jpeg jpe jfif', 'image/jpeg'],
    ['webp', 'WebP', 'webp', 'image/webp'],
    ['gif', 'GIF', 'gif', 'image/gif'],
    ['avif', 'AVIF', 'avif', 'image/avif'],
    ['heic', 'HEIC', 'heic heif hif', 'image/heic image/heif'],
    ['jxl', 'JPEG XL', 'jxl', 'image/jxl'],
    ['bmp', 'Bitmap', 'bmp dib', 'image/bmp image/x-ms-bmp'],
    ['tiff', 'TIFF', 'tiff tif', 'image/tiff'],
    ['svg', 'SVG', 'svg', 'image/svg+xml'],
    ['ico', 'Icon', 'ico', 'image/x-icon image/vnd.microsoft.icon'],
    ['cur', 'Cursor', 'cur'],
    ['psd', 'Photoshop', 'psd psb', 'image/vnd.adobe.photoshop'],
    ['xcf', 'GIMP', 'xcf', 'image/x-xcf'],
    ['tga', 'Targa', 'tga icb vda vst', 'image/x-tga'],
    ['qoi', 'QOI', 'qoi'],
    ['jp2', 'JPEG 2000', 'jp2 j2k jpf jpx jpm', 'image/jp2'],
    ['dds', 'DirectDraw Surface', 'dds', 'image/vnd-ms.dds'],
    ['exr', 'OpenEXR', 'exr', 'image/x-exr'],
    ['hdr', 'Radiance HDR', 'hdr', 'image/vnd.radiance'],
    ['ppm', 'Portable Pixmap', 'ppm', 'image/x-portable-pixmap'],
    ['pgm', 'Portable Graymap', 'pgm', 'image/x-portable-graymap'],
    ['pbm', 'Portable Bitmap', 'pbm', 'image/x-portable-bitmap'],
    ['pnm', 'Portable Anymap', 'pnm', 'image/x-portable-anymap'],
    ['pam', 'Portable Arbitrary Map', 'pam'],
    ['pcx', 'PCX', 'pcx', 'image/x-pcx'],
    ['sgi', 'Silicon Graphics', 'sgi rgb'],
    ['sun', 'Sun Raster', 'ras sun', 'image/x-sun-raster'],
    ['xpm', 'X PixMap', 'xpm', 'image/x-xpixmap'],
    ['xbm', 'X BitMap', 'xbm', 'image/x-xbitmap'],
    ['wbmp', 'Wireless Bitmap', 'wbmp', 'image/vnd.wap.wbmp'],
    ['fits', 'FITS', 'fits fts fit', 'image/fits'],
    ['dpx', 'DPX', 'dpx', 'image/x-dpx'],
    ['miff', 'MIFF', 'miff'],
    ['farbfeld', 'Farbfeld', 'ff'],
    ['dng', 'Adobe DNG (RAW)', 'dng', 'image/x-adobe-dng'],
    ['cr2', 'Canon RAW', 'cr2 cr3 crw', 'image/x-canon-cr2'],
    ['nef', 'Nikon RAW', 'nef nrw', 'image/x-nikon-nef'],
    ['arw', 'Sony RAW', 'arw srf sr2', 'image/x-sony-arw'],
    ['orf', 'Olympus RAW', 'orf', 'image/x-olympus-orf'],
    ['rw2', 'Panasonic RAW', 'rw2', 'image/x-panasonic-rw2'],
    ['raf', 'Fujifilm RAW', 'raf', 'image/x-fuji-raf'],
    ['pef', 'Pentax RAW', 'pef', 'image/x-pentax-pef'],
  ],
  video: [
    ['mp4', 'MP4', 'mp4', 'video/mp4'],
    ['webm', 'WebM', 'webm', 'video/webm'],
    ['mkv', 'Matroska', 'mkv', 'video/x-matroska'],
    ['mov', 'QuickTime', 'mov qt', 'video/quicktime'],
    ['avi', 'AVI', 'avi', 'video/x-msvideo'],
    ['wmv', 'Windows Media Video', 'wmv', 'video/x-ms-wmv'],
    ['flv', 'Flash Video', 'flv', 'video/x-flv'],
    ['mpeg', 'MPEG', 'mpeg mpg mpe', 'video/mpeg'],
    ['ts', 'MPEG-TS', 'ts mts m2ts', 'video/mp2t'],
    ['m4v', 'M4V', 'm4v', 'video/x-m4v'],
    ['3gp', '3GP', '3gp 3g2', 'video/3gpp'],
    ['ogv', 'Ogg Video', 'ogv', 'video/ogg'],
    ['vob', 'DVD Video', 'vob'],
    ['asf', 'ASF', 'asf', 'video/x-ms-asf'],
    ['f4v', 'F4V', 'f4v'],
    ['rm', 'RealMedia', 'rm rmvb', 'application/vnd.rn-realmedia'],
  ],
  audio: [
    ['mp3', 'MP3', 'mp3', 'audio/mpeg'],
    ['wav', 'WAV', 'wav wave', 'audio/wav audio/x-wav audio/vnd.wave'],
    ['ogg', 'Ogg Vorbis', 'ogg oga', 'audio/ogg'],
    ['opus', 'Opus', 'opus', 'audio/opus'],
    ['flac', 'FLAC', 'flac', 'audio/flac audio/x-flac'],
    ['aac', 'AAC', 'aac', 'audio/aac'],
    ['m4a', 'M4A', 'm4a m4b', 'audio/mp4 audio/x-m4a'],
    ['wma', 'Windows Media Audio', 'wma', 'audio/x-ms-wma'],
    ['aiff', 'AIFF', 'aiff aif aifc', 'audio/aiff audio/x-aiff'],
    ['ac3', 'Dolby AC-3', 'ac3', 'audio/ac3'],
    ['mp2', 'MPEG Layer II', 'mp2', 'audio/mpeg'],
    ['caf', 'Core Audio', 'caf', 'audio/x-caf'],
    ['au', 'Sun Audio', 'au snd', 'audio/basic'],
    ['mka', 'Matroska Audio', 'mka', 'audio/x-matroska'],
    ['amr', 'AMR', 'amr', 'audio/amr'],
    ['ape', "Monkey's Audio", 'ape'],
    ['wv', 'WavPack', 'wv', 'audio/x-wavpack'],
  ],
  document: [
    ['pdf', 'PDF', 'pdf', 'application/pdf'],
    ['docx', 'Word', 'docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    ['odt', 'OpenDocument Text', 'odt', 'application/vnd.oasis.opendocument.text'],
    ['rtf', 'Rich Text', 'rtf', 'application/rtf text/rtf'],
    ['html', 'HTML', 'html htm xhtml', 'text/html application/xhtml+xml'],
    ['md', 'Markdown', 'md markdown mdown mkd', 'text/markdown'],
    ['rst', 'reStructuredText', 'rst', 'text/x-rst'],
    ['tex', 'LaTeX', 'tex latex ltx', 'application/x-tex text/x-tex'],
    ['typ', 'Typst', 'typ'],
    ['adoc', 'AsciiDoc', 'adoc asciidoc asc'],
    ['org', 'Org mode', 'org'],
    ['textile', 'Textile', 'textile'],
    ['wiki', 'MediaWiki', 'wiki mediawiki'],
    ['dokuwiki', 'DokuWiki', 'dokuwiki'],
    ['jira', 'Jira markup', 'jira'],
    ['creole', 'Creole', 'creole'],
    ['djot', 'Djot', 'dj djot'],
    ['muse', 'Emacs Muse', 'muse'],
    ['t2t', 'txt2tags', 't2t'],
    ['opml', 'OPML', 'opml', 'text/x-opml'],
    ['dbk', 'DocBook', 'dbk docbook', 'application/docbook+xml'],
    ['jats', 'JATS XML', 'jats'],
    ['tei', 'TEI XML', 'tei'],
    ['ipynb', 'Jupyter Notebook', 'ipynb', 'application/x-ipynb+json'],
    ['man', 'Man page', 'man 1 2 3 4 5 6 7 8 9', 'text/troff'],
    ['texi', 'Texinfo', 'texi texinfo', 'application/x-texinfo'],
    ['icml', 'InDesign ICML', 'icml'],
    ['context', 'ConTeXt', 'ctx'],
    ['ms', 'groff ms', 'ms'],
    ['bbcode', 'BBCode', 'bbcode'],
    ['xwiki', 'XWiki', 'xwiki'],
    ['zimwiki', 'ZimWiki', 'zim'],
    ['revealjs', 'reveal.js slides', 'reveal.html'],
    ['bib', 'BibTeX', 'bib bibtex', 'application/x-bibtex'],
    ['ris', 'RIS citations', 'ris', 'application/x-research-info-systems'],
    ['csljson', 'CSL JSON', 'csl.json'],
  ],
  ebook: [
    ['epub', 'EPUB', 'epub', 'application/epub+zip'],
    ['fb2', 'FictionBook', 'fb2', 'application/x-fictionbook+xml'],
  ],
  spreadsheet: [
    ['xlsx', 'Excel', 'xlsx xlsm', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    ['xls', 'Excel 97-2003', 'xls', 'application/vnd.ms-excel'],
    ['xlsb', 'Excel Binary', 'xlsb', 'application/vnd.ms-excel.sheet.binary.macroenabled.12'],
    ['ods', 'OpenDocument Spreadsheet', 'ods', 'application/vnd.oasis.opendocument.spreadsheet'],
    ['fods', 'Flat ODS', 'fods'],
    ['numbers', 'Apple Numbers', 'numbers', 'application/x-iwork-numbers-sffnumbers'],
    ['csv', 'CSV', 'csv', 'text/csv'],
    ['tsv', 'TSV', 'tsv tab', 'text/tab-separated-values'],
    ['dbf', 'dBASE', 'dbf', 'application/dbase'],
    ['slk', 'SYLK', 'slk sylk'],
    ['dif', 'DIF', 'dif'],
  ],
  presentation: [
    ['pptx', 'PowerPoint', 'pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  ],
  data: [
    ['json', 'JSON', 'json', 'application/json'],
    ['yaml', 'YAML', 'yaml yml', 'application/yaml text/yaml'],
    ['toml', 'TOML', 'toml', 'application/toml'],
    ['xml', 'XML', 'xml', 'application/xml text/xml'],
    ['base64', 'Base64', 'b64 base64'],
    ['hexdump', 'Hex dump', 'hex.txt'],
    ['dataurl', 'Data URL', 'dataurl.txt'],
  ],
  archive: [
    ['zip', 'ZIP', 'zip', 'application/zip application/x-zip-compressed'],
    ['7z', '7-Zip', '7z', 'application/x-7z-compressed'],
    ['rar', 'RAR', 'rar', 'application/vnd.rar application/x-rar-compressed'],
    ['tar', 'TAR', 'tar', 'application/x-tar'],
    ['tgz', 'TAR.GZ', 'tar.gz tgz', 'application/x-compressed-tar'],
    ['tbz2', 'TAR.BZ2', 'tar.bz2 tbz2 tbz'],
    ['txz', 'TAR.XZ', 'tar.xz txz'],
    ['gz', 'Gzip', 'gz gzip', 'application/gzip'],
    ['bz2', 'Bzip2', 'bz2', 'application/x-bzip2'],
    ['xz', 'XZ', 'xz', 'application/x-xz'],
    ['iso', 'ISO image', 'iso', 'application/x-iso9660-image'],
    ['cab', 'Cabinet', 'cab', 'application/vnd.ms-cab-compressed'],
    ['cpio', 'CPIO', 'cpio', 'application/x-cpio'],
    ['xar', 'XAR', 'xar pkg'],
    ['lha', 'LHA', 'lha lzh'],
    ['deb', 'Debian package', 'deb', 'application/vnd.debian.binary-package'],
    ['files', 'Extracted files', ''],
  ],
  font: [
    ['ttf', 'TrueType', 'ttf', 'font/ttf'],
    ['otf', 'OpenType', 'otf', 'font/otf'],
    ['woff', 'WOFF', 'woff', 'font/woff'],
    ['woff2', 'WOFF2', 'woff2', 'font/woff2'],
    ['eot', 'Embedded OpenType', 'eot', 'application/vnd.ms-fontobject'],
  ],
  model: [
    ['glb', 'glTF Binary', 'glb', 'model/gltf-binary'],
    ['gltf', 'glTF', 'gltf', 'model/gltf+json'],
    ['obj', 'Wavefront OBJ', 'obj', 'model/obj'],
    ['stl', 'STL', 'stl', 'model/stl'],
    ['ply', 'PLY', 'ply'],
    ['fbx', 'FBX', 'fbx'],
    ['dae', 'Collada', 'dae', 'model/vnd.collada+xml'],
    ['3mf', '3D Manufacturing', '3mf', 'model/3mf'],
    ['3ds', '3D Studio', '3ds'],
    ['amf', 'AMF', 'amf'],
    ['usdz', 'USDZ', 'usdz', 'model/vnd.usdz+zip'],
  ],
  subtitle: [
    ['srt', 'SubRip', 'srt', 'application/x-subrip'],
    ['vtt', 'WebVTT', 'vtt', 'text/vtt'],
    ['ass', 'Advanced SubStation', 'ass ssa', 'text/x-ssa'],
    ['sbv', 'YouTube SBV', 'sbv'],
    ['lrc', 'Lyrics (LRC)', 'lrc'],
  ],
  text: [
    ['txt', 'Plain text', 'txt text log conf cfg ini', 'text/plain'],
    ['asciiart', 'ASCII art', 'ascii.txt'],
  ],
  other: [['bin', 'Binary file', 'bin', 'application/octet-stream']],
};

export const FORMATS: Format[] = Object.entries(table).flatMap(([category, rows]) =>
  rows.map(([id, name, exts, mimes]) => ({
    id,
    name,
    exts: exts ? exts.split(' ') : [],
    mimes: mimes ? mimes.split(' ') : [],
    category: category as Category,
  })),
);

const byId = new Map(FORMATS.map((f) => [f.id, f]));

export function getFormat(id: string): Format {
  return byId.get(id) ?? byId.get('bin')!;
}

export function hasFormat(id: string): boolean {
  return byId.has(id);
}

/** Primary extension used to name an output file. */
export function extFor(id: string): string {
  return getFormat(id).exts[0] ?? id;
}

/** Extension lookup, longest compound extension first (".tar.gz" before ".gz"). */
const extEntries = FORMATS.flatMap((f) => f.exts.map((e) => [e, f.id] as const))
  // Only the first format to claim an extension owns it.
  .filter(([e], i, all) => all.findIndex(([x]) => x === e) === i)
  .sort((a, b) => b[0].length - a[0].length);

export function formatFromName(name: string): string | undefined {
  const lower = name.toLowerCase();
  for (const [ext, id] of extEntries) {
    if (lower.endsWith('.' + ext)) return id;
  }
  return undefined;
}

export function formatFromMime(mime: string): string | undefined {
  if (!mime) return undefined;
  const m = mime.toLowerCase().split(';')[0].trim();
  return FORMATS.find((f) => f.mimes.includes(m))?.id;
}

export function mimeFor(id: string): string {
  return getFormat(id).mimes[0] ?? 'application/octet-stream';
}

/** Name of the input without its (possibly compound) extension. */
export function baseName(name: string): string {
  const lower = name.toLowerCase();
  for (const [ext] of extEntries) {
    if (lower.endsWith('.' + ext) && lower.length > ext.length + 1) return name.slice(0, -(ext.length + 1));
  }
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

export const CATEGORY_ORDER: Category[] = [
  'image',
  'video',
  'audio',
  'document',
  'ebook',
  'spreadsheet',
  'presentation',
  'data',
  'archive',
  'font',
  'model',
  'subtitle',
  'text',
  'other',
];
