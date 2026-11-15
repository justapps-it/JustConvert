// Subtitle formats: SRT, WebVTT, ASS/SSA, YouTube SBV and LRC lyrics.
import type { ConvertRequest, FileData } from '../core/types';
import { decodeText, rename, textFile } from './util';

export interface Cue {
  start: number; // ms
  end: number;
  text: string;
}

function parseTime(s: string): number {
  const m = s.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?$/);
  if (!m) return NaN;
  const [, h = '0', mi, se, frac = '0'] = m;
  const ms = Number(frac.padEnd(3, '0').slice(0, 3));
  return ((Number(h) * 60 + Number(mi)) * 60 + Number(se)) * 1000 + ms;
}

const pad = (n: number, w = 2) => String(Math.floor(n)).padStart(w, '0');
function fmt(ms: number, sep: string, hourDigits = 2, fracDigits = 3): string {
  const h = ms / 3600000;
  const m = (ms % 3600000) / 60000;
  const s = (ms % 60000) / 1000;
  const frac = fracDigits === 3 ? pad(ms % 1000, 3) : pad((ms % 1000) / 10, 2);
  return `${pad(h, hourDigits)}:${pad(m)}:${pad(s)}${sep}${frac}`;
}

function parseBlocks(text: string, arrow: RegExp): Cue[] {
  const cues: Cue[] = [];
  for (const block of text.replace(/\r/g, '').split(/\n\s*\n/)) {
    const lines = block.split('\n').filter((l) => l.length);
    const idx = lines.findIndex((l) => arrow.test(l));
    if (idx < 0) continue;
    const [a, b] = lines[idx].split(arrow);
    const start = parseTime(a);
    const end = parseTime(b.trim().split(/\s+/)[0]);
    if (Number.isNaN(start) || Number.isNaN(end)) continue;
    cues.push({ start, end, text: lines.slice(idx + 1).join('\n') });
  }
  return cues;
}

function parseAss(text: string): Cue[] {
  const cues: Cue[] = [];
  let format: string[] = ['Layer', 'Start', 'End', 'Style', 'Name', 'MarginL', 'MarginR', 'MarginV', 'Effect', 'Text'];
  let inEvents = false;
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    if (/^\[.*\]$/.test(line)) inEvents = /^\[events\]$/i.test(line);
    if (!inEvents) continue;
    if (/^format:/i.test(line)) format = line.slice(7).split(',').map((s) => s.trim());
    else if (/^dialogue:/i.test(line)) {
      const parts = line.slice(9).split(',');
      const fields = parts.slice(0, format.length - 1).map((s) => s.trim());
      fields.push(parts.slice(format.length - 1).join(','));
      const get = (k: string) => fields[format.findIndex((f) => f.toLowerCase() === k)] ?? '';
      cues.push({
        start: parseTime(get('start')),
        end: parseTime(get('end')),
        text: get('text').replace(/\{[^}]*\}/g, '').replace(/\\N/gi, '\n'),
      });
    }
  }
  return cues.filter((c) => !Number.isNaN(c.start));
}

function parseLrc(text: string): Cue[] {
  const items: { start: number; text: string }[] = [];
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const stamps = [...line.matchAll(/\[(\d+):(\d{1,2}(?:[.:]\d+)?)\]/g)];
    if (!stamps.length) continue;
    const content = line.replace(/\[[^\]]*\]/g, '').trim();
    for (const s of stamps) {
      const [sec, frac = '0'] = s[2].split(/[.:]/);
      items.push({ start: Number(s[1]) * 60000 + Number(sec) * 1000 + Number(frac.padEnd(3, '0').slice(0, 3)), text: content });
    }
  }
  items.sort((a, b) => a.start - b.start);
  return items.map((it, i) => ({ start: it.start, end: items[i + 1]?.start ?? it.start + 4000, text: it.text }));
}

export function parse(text: string, from: string): Cue[] {
  switch (from) {
    case 'srt':
      return parseBlocks(text, /\s*-->\s*/);
    case 'vtt':
      return parseBlocks(text.replace(/^WEBVTT[^\n]*\n/, ''), /\s*-->\s*/);
    case 'sbv':
      return parseBlocks(text.replace(/^(\d[\d:.]*),(\d[\d:.]*)$/gm, '$1 --> $2'), /\s*-->\s*/);
    case 'ass':
      return parseAss(text);
    case 'lrc':
      return parseLrc(text);
    default:
      throw new Error(`Unsupported subtitle format ${from}`);
  }
}

export function write(cues: Cue[], to: string): string {
  switch (to) {
    case 'srt':
      return cues.map((c, i) => `${i + 1}\n${fmt(c.start, ',')} --> ${fmt(c.end, ',')}\n${c.text}\n`).join('\n');
    case 'vtt':
      return 'WEBVTT\n\n' + cues.map((c) => `${fmt(c.start, '.')} --> ${fmt(c.end, '.')}\n${c.text}\n`).join('\n');
    case 'sbv':
      return cues.map((c) => `${fmt(c.start, '.', 1)},${fmt(c.end, '.', 1)}\n${c.text}\n`).join('\n');
    case 'lrc':
      return cues
        .map((c) => `[${pad(c.start / 60000)}:${pad((c.start % 60000) / 1000)}.${pad((c.start % 1000) / 10)}]${c.text.replace(/\n/g, ' ')}`)
        .join('\n') + '\n';
    case 'ass':
      return `[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,64,&H00FFFFFF,&H000000FF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,3,1,2,40,40,50,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${cues.map((c) => `Dialogue: 0,${fmt(c.start, '.', 1, 2)},${fmt(c.end, '.', 1, 2)},Default,,0,0,0,,${c.text.replace(/\n/g, '\\N')}`).join('\n')}
`;
    default:
      throw new Error(`Unsupported subtitle format ${to}`);
  }
}

export async function convert({ file, from, to }: ConvertRequest): Promise<FileData[]> {
  const cues = parse(decodeText(file.data), from);
  if (!cues.length) throw new Error('No subtitles found in the file');
  return [textFile(rename(file.name, to), write(cues, to))];
}
