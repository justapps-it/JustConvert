// Pandoc compiled to WebAssembly: the universal document converter.
import { createPandocInstance } from 'pandoc-wasm-core';
import type { ConvertRequest, EngineContext, FileData } from '../core/types';
import { decodeText, rename } from './util';

type Pandoc = Awaited<ReturnType<typeof createPandocInstance>>;
let instance: Promise<Pandoc> | undefined;

const NAMES: Record<string, string> = {
  md: 'markdown', tex: 'latex', typ: 'typst', adoc: 'asciidoc', wiki: 'mediawiki', dbk: 'docbook',
  bib: 'bibtex', texi: 'texinfo', txt: 'plain',
};
const BINARY_IN = new Set(['docx', 'odt', 'epub', 'pptx']);
const BINARY_OUT = new Set(['docx', 'odt', 'epub', 'pptx']);
const STANDALONE = new Set(['html', 'tex', 'context', 'revealjs', 'man', 'texi', 'dbk', 'jats', 'tei', 'rtf', 'icml', 'opml', 'fb2', 'ms']);

export async function convert({ file, from, to, options }: ConvertRequest, ctx: EngineContext): Promise<FileData[]> {
  instance ??= ctx.asset('pandoc/pandoc.wasm').then((wasm) => createPandocInstance(wasm as Uint8Array<ArrayBuffer>));
  let pandoc: Pandoc;
  try {
    pandoc = await instance;
  } catch (e) {
    instance = undefined;
    throw e;
  }
  ctx.progress(null, 'convert');

  const inName = `input.${from}`;
  const outName = `output.${to}`;
  const opts: Record<string, unknown> = {
    from: NAMES[from] ?? from,
    to: NAMES[to] ?? to,
    standalone: STANDALONE.has(to) || BINARY_OUT.has(to),
  };
  if (to === 'html' || to === 'revealjs') opts['embed-resources'] = true;
  if (options.toc === true) opts['table-of-contents'] = true;
  if (BINARY_OUT.has(to)) opts['output-file'] = outName;

  const files: Record<string, Blob | string> = {};
  let stdin: string | null = null;
  if (BINARY_IN.has(from)) {
    files[inName] = new Blob([file.data as BlobPart]);
    opts['input-files'] = [inName];
  } else {
    stdin = decodeText(file.data);
  }

  const res = await pandoc.convert(opts, stdin, files);
  let data: Uint8Array | undefined;
  if (BINARY_OUT.has(to)) {
    const blob = res.files[outName] as Blob | undefined;
    if (blob) data = new Uint8Array(await blob.arrayBuffer());
  } else if (res.stdout) {
    data = new TextEncoder().encode(res.stdout);
  }
  if (!data?.length) throw new Error(res.stderr?.trim() || 'Pandoc produced no output');
  return [{ name: rename(file.name, to), data }];
}
