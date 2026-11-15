// Spreadsheets via SheetJS.
import * as XLSX from '@e965/xlsx';
import type { ConvertRequest, FileData } from '../core/types';
import { rename, textFile } from './util';

const BOOK_TYPE: Record<string, XLSX.BookType> = {
  xlsx: 'xlsx', xls: 'biff8', xlsb: 'xlsb', ods: 'ods', fods: 'fods', html: 'html', dbf: 'dbf', slk: 'sylk', dif: 'dif',
};

export async function convert({ file, from, to }: ConvertRequest): Promise<FileData[]> {
  const wb = XLSX.read(file.data, { type: 'array', cellDates: true, ...(from === 'tsv' ? { FS: '\t' } : {}) });
  const names = wb.SheetNames;
  if (!names.length) throw new Error('The spreadsheet is empty');

  if (to === 'json') {
    const all = Object.fromEntries(names.map((n) => [n, XLSX.utils.sheet_to_json(wb.Sheets[n], { defval: null })]));
    const value = names.length === 1 ? all[names[0]] : all;
    return [textFile(rename(file.name, 'json'), JSON.stringify(value, null, 2) + '\n')];
  }
  if (to === 'csv' || to === 'tsv') {
    // One file per sheet: CSV can't hold more than one table.
    return names.map((n) =>
      textFile(
        rename(file.name, to, names.length > 1 ? `-${n.replace(/[\\/:*?"<>|]/g, '_')}` : ''),
        XLSX.utils.sheet_to_csv(wb.Sheets[n], { FS: to === 'tsv' ? '\t' : ',', blankrows: false }) + '\n',
      ),
    );
  }
  const bookType = BOOK_TYPE[to];
  if (!bookType) throw new Error(`Unsupported spreadsheet format ${to}`);
  const out = XLSX.write(wb, { bookType, type: 'array', compression: true }) as ArrayBuffer;
  return [{ name: rename(file.name, to), data: new Uint8Array(out) }];
}
