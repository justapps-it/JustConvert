// FFmpeg compiled to WebAssembly for audio and video.
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { extFor, getFormat } from '../core/formats';
import type { ConvertRequest, EngineContext, FileData, Options } from '../core/types';
import { optNum, rename } from './util';

let instance: Promise<FFmpeg> | undefined;
let logTail: string[] = [];
let onProgress: ((p: number) => void) | undefined;

async function getFFmpeg(ctx: EngineContext): Promise<FFmpeg> {
  instance ??= (async () => {
    const ff = new FFmpeg();
    ff.on('log', ({ message }) => {
      logTail.push(message);
      if (logTail.length > 30) logTail.shift();
    });
    ff.on('progress', ({ progress }) => onProgress?.(progress));
    const [coreURL, wasmURL] = await Promise.all([
      ctx.assetUrl('ffmpeg/ffmpeg-core.js'),
      ctx.assetUrl('ffmpeg/ffmpeg-core.wasm'),
    ]);
    await ff.load({ coreURL, wasmURL });
    return ff;
  })();
  try {
    return await instance;
  } catch (e) {
    instance = undefined;
    throw e;
  }
}

type Quality = 'high' | 'medium' | 'low';
const pick = <T,>(q: Quality, high: T, medium: T, low: T) => (q === 'high' ? high : q === 'low' ? low : medium);

function videoCodec(to: string, q: Quality): string[] {
  const x264 = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', pick(q, '20', '26', '32'), '-pix_fmt', 'yuv420p'];
  switch (to) {
    case 'mp4':
    case 'm4v':
    case 'mov':
      return [...x264, '-movflags', '+faststart'];
    case 'mkv':
    case 'ts':
    case '3gp':
      return x264;
    case 'webm':
      return ['-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '8', '-crf', pick(q, '8', '16', '32'), '-b:v', pick(q, '4M', '2M', '800k')];
    case 'ogv':
      return ['-c:v', 'libtheora', '-q:v', pick(q, '8', '6', '3')];
    case 'avi':
      return ['-c:v', 'mpeg4', '-q:v', pick(q, '2', '5', '10')];
    case 'flv':
      return ['-c:v', 'flv1', '-q:v', pick(q, '2', '5', '10')];
    case 'wmv':
      return ['-c:v', 'wmv2', '-b:v', pick(q, '4M', '2M', '800k')];
    case 'mpeg':
      return ['-c:v', 'mpeg2video', '-q:v', pick(q, '2', '5', '10')];
    default:
      return [];
  }
}

const VIDEO_AUDIO: Record<string, string> = {
  mp4: 'aac', m4v: 'aac', mov: 'aac', mkv: 'aac', ts: 'aac', '3gp': 'aac',
  webm: 'libopus', ogv: 'libvorbis', avi: 'libmp3lame', flv: 'libmp3lame', wmv: 'wmav2', mpeg: 'mp2',
};

const AUDIO: Record<string, string[]> = {
  mp3: ['-c:a', 'libmp3lame'],
  wav: ['-c:a', 'pcm_s16le'],
  ogg: ['-c:a', 'libvorbis'],
  opus: ['-c:a', 'libopus'],
  flac: ['-c:a', 'flac'],
  aac: ['-c:a', 'aac', '-f', 'adts'],
  m4a: ['-c:a', 'aac'],
  wma: ['-c:a', 'wmav2'],
  aiff: ['-c:a', 'pcm_s16be'],
  ac3: ['-c:a', 'ac3'],
  mp2: ['-c:a', 'mp2'],
  caf: ['-c:a', 'alac'],
  au: ['-c:a', 'pcm_s16be'],
  mka: ['-c:a', 'libvorbis'],
};
const LOSSY_DEFAULT: Record<string, string> = {
  mp3: '192k', ogg: '192k', opus: '128k', aac: '192k', m4a: '192k', wma: '192k', ac3: '192k', mp2: '192k', mka: '192k',
};

export function buildArgs(from: string, to: string, inName: string, outName: string, o: Options): string[] {
  const q = (String(o.vquality || 'medium') as Quality);
  const width = optNum(o.width);
  const fps = optNum(o.fps);
  const start = String(o.start ?? '').trim();
  const duration = String(o.duration ?? '').trim();
  const inCat = getFormat(from).category;
  const outCat = getFormat(to).category;
  const abitrate = o.abitrate && o.abitrate !== 'auto' ? String(o.abitrate) : undefined;

  const args: string[] = [];
  const stillImage = inCat === 'image' && from !== 'gif';
  if (stillImage) args.push('-loop', '1');
  if (start) args.push('-ss', start);
  args.push('-i', inName);
  if (duration) args.push('-t', duration);
  else if (stillImage) args.push('-t', '5');

  // Video/animation → still image.
  if (outCat === 'image' && to !== 'gif') {
    if (inCat === 'audio') {
      return [...args, '-filter_complex', `showwavespic=s=${width ?? 1600}x${Math.round((width ?? 1600) / 4)}:colors=0x6d5efc`, '-frames:v', '1', outName];
    }
    const vf = width ? ['-vf', `scale=${width}:-2`] : [];
    return [...args, ...vf, '-frames:v', '1', ...(to === 'jpg' ? ['-q:v', '2'] : []), outName];
  }

  if (to === 'gif') {
    const f = fps ?? 12;
    const w = width ?? 480;
    return [
      ...args,
      '-vf',
      `fps=${f},scale=${w}:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`,
      '-loop', '0',
      outName,
    ];
  }

  if (outCat === 'audio') {
    const codec = AUDIO[to] ?? [];
    const br = abitrate ?? LOSSY_DEFAULT[to];
    return [...args, '-vn', ...codec, ...(br ? ['-b:a', br] : []), outName];
  }

  // Video output.
  const filters: string[] = [];
  if (width) filters.push(`scale=${width}:-2`);
  else filters.push('scale=trunc(iw/2)*2:trunc(ih/2)*2'); // most codecs need even sizes
  if (fps) filters.push(`fps=${fps}`);
  const audio =
    o.mute === true || stillImage || from === 'gif'
      ? ['-an']
      : ['-c:a', VIDEO_AUDIO[to] ?? 'aac', ...(abitrate ? ['-b:a', abitrate] : []), ...(to === 'flv' ? ['-ar', '44100'] : [])];
  return [...args, '-vf', filters.join(','), ...videoCodec(to, q), ...audio, outName];
}

export async function convert({ file, from, to, options }: ConvertRequest, ctx: EngineContext): Promise<FileData[]> {
  const ff = await getFFmpeg(ctx);
  ctx.progress(0, 'convert');
  const inName = `input.${extFor(from)}`;
  const outName = `output.${extFor(to)}`;
  await ff.writeFile(inName, file.data);
  logTail = [];
  onProgress = (p) => ctx.progress(Math.max(0, Math.min(1, p)), 'convert');
  try {
    const code = await ff.exec(buildArgs(from, to, inName, outName, options));
    if (code !== 0) {
      const reason = logTail.filter((l) => !/^\s*(frame|size)=/.test(l)).slice(-4).join('\n');
      throw new Error(`FFmpeg failed (${code}).\n${reason}`);
    }
    const data = (await ff.readFile(outName)) as Uint8Array;
    if (!data.length) throw new Error('FFmpeg produced an empty file');
    return [{ name: rename(file.name, to), data }];
  } finally {
    onProgress = undefined;
    await ff.deleteFile(inName).catch(() => {});
    await ff.deleteFile(outName).catch(() => {});
  }
}
