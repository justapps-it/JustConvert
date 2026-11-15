// Fonts: TTF, OTF, WOFF, WOFF2, EOT.
import { Font, woff2 } from 'fonteditor-core';
import type { ConvertRequest, EngineContext, FileData } from '../core/types';
import { rename, toBytes } from './util';

let woff2Ready: Promise<unknown> | undefined;

type FontType = 'ttf' | 'otf' | 'woff' | 'woff2' | 'eot';

export async function convert({ file, from, to }: ConvertRequest, ctx: EngineContext): Promise<FileData[]> {
  if (from === 'woff2' || to === 'woff2') {
    woff2Ready ??= ctx.assetUrl('woff2/woff2.wasm').then((url) => woff2.init(url));
    await woff2Ready;
  }
  const buffer = file.data.buffer.slice(file.data.byteOffset, file.data.byteOffset + file.data.byteLength) as ArrayBuffer;
  const font = Font.create(buffer, { type: from as FontType, hinting: true, kerning: true });
  const out = font.write({ type: to as FontType, hinting: true, kerning: true });
  return [{ name: rename(file.name, to), data: toBytes(out as ArrayBuffer) }];
}
