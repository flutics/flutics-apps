import { t } from '../i18n';
import { files, toast } from '@flutics/sdk';
import { toCsv } from '../flutics-ui';

const ptNum = (n: number) => String(n).replace('.', ',');

// Boxed so toCsv (which only neutralises primitive strings) keeps negative numbers numeric in Excel.
const mapRow = (row: unknown[]) => row.map((c) => (typeof c === 'number' && Number.isFinite(c) ? Object(ptNum(c)) : c));

export function csvText(header: string[], rows: unknown[][]): string {
  return toCsv(header, rows.map(mapRow));
}

export async function exportCsv(filename: string, header: string[], rows: unknown[][]) {
  try {
    await files.save(csvText(header, rows), { filename, contentType: 'text/csv;charset=utf-8' });
    toast(t('CSV exported'));
  } catch {
    toast(t('Could not export the CSV'), 'error');
  }
}