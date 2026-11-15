import { baseName, extFor } from '../core/formats';
import type { FileData, OptionValue } from '../core/types';

export function rename(name: string, to: string, suffix = ''): string {
  return `${baseName(name)}${suffix}.${extFor(to)}`;
}

export function decodeText(data: Uint8Array): string {
  let bytes = data;
  // Strip UTF-8 BOM.
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) bytes = bytes.subarray(3);
  // UTF-16 with BOM.
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

export const encodeText = (s: string) => new TextEncoder().encode(s);

export function textFile(name: string, text: string, format?: string): FileData {
  return { name, data: encodeText(text), format };
}

export function num(v: OptionValue | undefined, fallback: number): number {
  if (v === undefined || v === '' || v === null) return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function optNum(v: OptionValue | undefined): number | undefined {
  if (v === undefined || v === '' || v === null) return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

export function toBytes(buf: ArrayBuffer | ArrayBufferView): Uint8Array {
  if (buf instanceof Uint8Array) return buf;
  if (ArrayBuffer.isView(buf)) return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  return new Uint8Array(buf);
}

/** Fits (w, h) inside the requested width/height keeping aspect ratio. */
export function targetSize(w: number, h: number, width?: number, height?: number): [number, number] {
  if (width && height) return [Math.round(width), Math.round(height)];
  if (width) return [Math.round(width), Math.max(1, Math.round((h * width) / w))];
  if (height) return [Math.max(1, Math.round((w * height) / h)), Math.round(height)];
  return [w, h];
}
