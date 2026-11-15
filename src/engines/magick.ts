// ImageMagick compiled to WebAssembly: ~45 read and ~35 write image formats,
// including HEIC, camera RAW, PSD, TIFF, JPEG XL, EXR...
import {
  ImageMagick,
  initializeImageMagick,
  MagickGeometry,
  MagickReadSettings,
  type IMagickImage,
  type MagickFormat,
} from '@imagemagick/magick-wasm';
import type { ConvertRequest, EngineContext, FileData } from '../core/types';
import { num, optNum, rename, targetSize } from './util';

let ready: Promise<void> | undefined;

const fmt = (id: string) => (id === 'jpg' ? 'JPEG' : id === 'svg' ? 'SVG' : id.toUpperCase()) as MagickFormat;
const ANIMATED = new Set(['gif', 'webp']);

export async function convert({ file, from, to, options }: ConvertRequest, ctx: EngineContext): Promise<FileData[]> {
  ready ??= ctx.asset('magick/magick.wasm').then((wasm) => initializeImageMagick(wasm));
  try {
    await ready;
  } catch (e) {
    ready = undefined;
    throw e;
  }
  ctx.progress(null, 'convert');

  const width = optNum(options.width);
  const height = optNum(options.height);
  const quality = num(options.quality, 90);
  const strip = options.strip === true;
  const settings = new MagickReadSettings({ format: fmt(from) });

  const apply = (img: IMagickImage) => {
    if (strip) img.strip();
    let w = width;
    let h = height;
    // ICO/CUR can't be bigger than 256 px.
    if ((to === 'ico' || to === 'cur') && !w && !h && (img.width > 256 || img.height > 256)) {
      if (img.width >= img.height) w = 256;
      else h = 256;
    }
    if (w || h) {
      const [tw, th] = targetSize(img.width, img.height, w, h);
      const g = new MagickGeometry(tw, th);
      g.ignoreAspectRatio = Boolean(width && height);
      img.resize(g);
    }
    img.quality = quality;
  };

  let out: Uint8Array | undefined;
  if (ANIMATED.has(from) && ANIMATED.has(to)) {
    ImageMagick.readCollection(file.data, settings, (images) => {
      images.forEach(apply);
      images.write(fmt(to), (data) => (out = data.slice()));
    });
  } else {
    ImageMagick.read(file.data, settings, (img) => {
      apply(img);
      img.write(fmt(to), (data) => (out = data.slice()));
    });
  }
  if (!out?.length) throw new Error('ImageMagick produced no output');
  return [{ name: rename(file.name, to), data: out }];
}
