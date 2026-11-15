import { describe, expect, it } from 'vitest';
import { detectFormat } from '../src/core/detect';
import { parseData, serializeData } from '../src/engines/data';
import { parse, write } from '../src/engines/subtitle';
import { convert as binary } from '../src/engines/binary';
import { buildArgs } from '../src/engines/ffmpeg';
import { stepOptions } from '../src/core/runner';

const enc = (s: string) => new TextEncoder().encode(s);
const dec = (b: Uint8Array) => new TextDecoder().decode(b);

describe('detect', () => {
  it('uses magic bytes', async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
    expect(await detectFormat('wrong.jpg', png)).toBe('png');
  });
  it('sniffs text', async () => {
    expect(await detectFormat('noext', enc('{"a":1}'))).toBe('json');
    expect(await detectFormat('noext', enc('WEBVTT\n\n00:00.000 --> 00:01.000\nhi'))).toBe('vtt');
    expect(await detectFormat('noext', enc('hello world'))).toBe('txt');
    expect(await detectFormat('notes.md', enc('# hi'))).toBe('md');
    expect(await detectFormat('blob', new Uint8Array([0, 1, 2, 3, 255]))).toBe('bin');
  });
});

describe('data', () => {
  const value = { name: 'JustConvert', tags: ['a', 'b'], nested: { n: 1, ok: true } };
  for (const f of ['json', 'yaml', 'toml', 'xml']) {
    it(`round-trips ${f}`, () => {
      const back = parseData(serializeData(value, f), f) as Record<string, unknown>;
      const v = (f === 'xml' ? (back.root as Record<string, unknown>) ?? back : back) as typeof value;
      expect(v.name).toBe('JustConvert');
      expect(v.nested.n).toBe(1);
    });
  }
  it('csv ↔ json', () => {
    const rows = parseData('a,b\n1,x\n2,y\n', 'csv');
    expect(rows).toEqual([{ a: 1, b: 'x' }, { a: 2, b: 'y' }]);
    expect(serializeData(rows, 'csv').trim()).toBe('a,b\r\n1,x\r\n2,y');
  });
});

describe('subtitles', () => {
  const srt = '1\n00:00:01,000 --> 00:00:02,500\nHello\nworld\n\n2\n00:01:00,000 --> 00:01:01,000\nBye\n';
  it('srt → vtt → ass → srt', () => {
    const cues = parse(srt, 'srt');
    expect(cues).toHaveLength(2);
    const vtt = write(cues, 'vtt');
    expect(vtt).toContain('00:00:01.000 --> 00:00:02.500');
    const ass = write(parse(vtt, 'vtt'), 'ass');
    expect(ass).toContain('Dialogue: 0,0:00:01.00,0:00:02.50,Default,,0,0,0,,Hello\\Nworld');
    expect(write(parse(ass, 'ass'), 'srt').trim()).toBe(srt.trim());
  });
  it('lrc and sbv', () => {
    const cues = parse(srt, 'srt');
    expect(parse(write(cues, 'sbv'), 'sbv')[1].start).toBe(60000);
    expect(write(cues, 'lrc')).toContain('[00:01.00]Hello world');
  });
});

describe('binary', () => {
  it('base64 and hexdump', async () => {
    const file = { name: 'a.bin', data: enc('hi!') };
    const [b] = await binary({ file, from: 'bin', to: 'base64', options: {} });
    expect(dec(b.data)).toBe('aGkh');
    expect(b.name).toBe('a.bin.b64');
    const [h] = await binary({ file, from: 'bin', to: 'hexdump', options: {} });
    expect(dec(h.data)).toContain('68 69 21');
    const [d] = await binary({ file: { name: 'a.png', data: enc('x') }, from: 'png', to: 'dataurl', options: {} });
    expect(dec(d.data)).toBe('data:image/png;base64,eA==');
  });
});

describe('ffmpeg args', () => {
  it('builds sensible commands', () => {
    expect(buildArgs('mov', 'mp4', 'i.mov', 'o.mp4', {}).join(' ')).toContain('-c:v libx264');
    expect(buildArgs('mp4', 'mp3', 'i', 'o.mp3', { abitrate: '320k' }).join(' ')).toContain('-vn -c:a libmp3lame -b:a 320k');
    expect(buildArgs('mp4', 'gif', 'i', 'o.gif', {}).join(' ')).toContain('palettegen');
    expect(buildArgs('png', 'mp4', 'i', 'o.mp4', {}).slice(0, 2)).toEqual(['-loop', '1']);
    expect(buildArgs('mp4', 'mp4', 'i', 'o', { start: '5', duration: '2' }).join(' ')).toContain('-ss 5 -i i -t 2');
  });
});

describe('options', () => {
  it('only passes options valid for the step', () => {
    const opts = { canvas: { quality: 50, width: 100 } };
    expect(stepOptions({ converter: 'canvas', from: 'heic', to: 'png' }, opts)).toEqual({ width: 100 });
    expect(stepOptions({ converter: 'canvas', from: 'png', to: 'jpg' }, opts)).toEqual({ quality: 50, width: 100 });
  });
});
