import { files, toast } from '@flutics/sdk';
import { t } from './i18n';

const ptNum = (n: number) => String(n).replace('.', ',');

// Boxed so toCsv (which only neutralises primitive strings) keeps negative numbers numeric in Excel.
const mapRow = (row: unknown[]) => row.map((c) => (typeof c === 'number' && Number.isFinite(c) ? Object(ptNum(c)) : c));

/** CSV with BOM and `;` (what pt-BR spreadsheets open correctly); formulas are neutralised. */
function toCsv(header: string[], rows: unknown[][]): string {
  const cell = (v: unknown) => {
    let s = v == null ? '' : String(v);
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\uFEFF' + [header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
}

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
