import { describe, expect, it } from 'vitest';
import { FORMATS, baseName, formatFromName } from '../src/core/formats';
import { findRoute, routesFrom } from '../src/core/graph';
import { CONVERTERS } from '../src/core/registry';

describe('formats', () => {
  it('maps extensions, compound ones first', () => {
    expect(formatFromName('a.tar.gz')).toBe('tgz');
    expect(formatFromName('a.gz')).toBe('gz');
    expect(formatFromName('IMG_1.HEIC')).toBe('heic');
    expect(formatFromName('x.jpeg')).toBe('jpg');
    expect(baseName('archive.tar.gz')).toBe('archive');
    expect(baseName('photo.final.png')).toBe('photo.final');
  });
  it('has unique ids', () => {
    const ids = FORMATS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('every converter edge references a known format', () => {
    const known = new Set(FORMATS.map((f) => f.id));
    for (const c of CONVERTERS)
      for (const e of c.edges) {
        for (const f of e.from === '*' ? [] : e.from) expect(known, `${c.id} from ${f}`).toContain(f);
        for (const f of e.to) expect(known, `${c.id} to ${f}`).toContain(f);
      }
  });
});

describe('graph', () => {
  it('finds direct routes', () => {
    expect(findRoute('png', 'jpg')?.steps).toEqual([{ converter: 'canvas', from: 'png', to: 'jpg' }]);
  });
  it('chains engines', () => {
    const r = findRoute('heic', 'pdf')!;
    expect(r.steps.map((s) => s.to)).toEqual(['jpg', 'pdf']);
    const doc = findRoute('docx', 'pdf')!;
    expect(doc.steps.map((s) => s.converter)).toEqual(['pandoc', 'htmlpdf']);
    expect(findRoute('xlsx', 'yaml')!.steps.map((s) => s.to)).toEqual(['json', 'yaml']);
  });
  it('every format can be converted to something', () => {
    for (const f of FORMATS) {
      if (f.id === 'files') continue;
      expect(routesFrom(f.id).size, f.id).toBeGreaterThan(0);
    }
  });
  it('unknown binaries still get generic targets', () => {
    expect([...routesFrom('bin').keys()].sort()).toEqual(['base64', 'dataurl', 'gz', 'hexdump', 'zip']);
  });
  it('reaches many targets from common formats', () => {
    expect(routesFrom('mp4').size).toBeGreaterThan(30);
    expect(routesFrom('docx').size).toBeGreaterThan(30);
    expect(routesFrom('jpg').size).toBeGreaterThan(30);
  });
});
