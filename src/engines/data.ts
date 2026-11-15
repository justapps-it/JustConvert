// Structured data: JSON, YAML, TOML, XML, CSV, TSV.
import Papa from 'papaparse';
import * as yaml from 'js-yaml';
import { parse as parseToml, stringify as stringifyToml } from 'smol-toml';
import { XMLBuilder, XMLParser } from 'fast-xml-parser';
import type { ConvertRequest, FileData } from '../core/types';
import { decodeText, num, rename, textFile } from './util';

export function parseData(text: string, from: string): unknown {
  switch (from) {
    case 'json':
      return JSON.parse(text);
    case 'yaml':
      return yaml.load(text);
    case 'toml':
      return parseToml(text);
    case 'xml':
      return new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', parseTagValue: true }).parse(text);
    case 'csv':
    case 'tsv': {
      const r = Papa.parse(text.trim(), { header: true, dynamicTyping: true, skipEmptyLines: true, delimiter: from === 'tsv' ? '\t' : '' });
      return r.data;
    }
    default:
      throw new Error(`Unsupported data format ${from}`);
  }
}

/** Finds the list of records in a value, for tabular outputs. */
function toRows(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    return value.map((v) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : { value: v }));
  }
  if (value && typeof value === 'object') {
    const arr = Object.values(value).find(Array.isArray);
    if (arr) return toRows(arr);
    return [value as Record<string, unknown>];
  }
  return [{ value }];
}

function flatten(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) out[k] = v && typeof v === 'object' && !(v instanceof Date) ? JSON.stringify(v) : v;
  return out;
}

export function serializeData(value: unknown, to: string, indent = 2): string {
  switch (to) {
    case 'json':
      return JSON.stringify(value, null, indent || undefined) + '\n';
    case 'yaml':
      return yaml.dump(value, { noRefs: true, lineWidth: 120 });
    case 'toml': {
      const obj = value && typeof value === 'object' && !Array.isArray(value) ? value : { items: value };
      return stringifyToml(JSON.parse(JSON.stringify(obj, (_, v) => (v === null ? '' : v))));
    }
    case 'xml': {
      let obj = value;
      const keys = obj && typeof obj === 'object' && !Array.isArray(obj) ? Object.keys(obj).filter((k) => k !== '?xml') : [];
      if (keys.length !== 1) obj = { root: Array.isArray(value) ? { item: value } : value };
      const xml = new XMLBuilder({
        ignoreAttributes: false,
        attributeNamePrefix: '@',
        format: indent > 0,
        indentBy: ' '.repeat(indent || 0),
        suppressEmptyNode: true,
      }).build(obj);
      return xml.startsWith('<?xml') ? xml : `<?xml version="1.0" encoding="UTF-8"?>\n${xml}`;
    }
    case 'csv':
    case 'tsv':
      return Papa.unparse(toRows(value).map(flatten), { delimiter: to === 'tsv' ? '\t' : ',' }) + '\n';
    default:
      throw new Error(`Unsupported data format ${to}`);
  }
}

export async function convert({ file, from, to, options }: ConvertRequest): Promise<FileData[]> {
  const value = parseData(decodeText(file.data), from);
  return [textFile(rename(file.name, to), serializeData(value, to, num(options.indent, 2)))];
}
