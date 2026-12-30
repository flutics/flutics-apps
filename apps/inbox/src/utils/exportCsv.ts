import { files, toast } from '@flutics/sdk';
import { t } from '../i18n';
import { toCsv } from '../flutics-ui';

export function csvText(header: string[], rows: unknown[][]): string {
  return toCsv(header, rows);
}

export async function exportCsv(filename: string, header: string[], rows: unknown[][]) {
  try {
    await files.save(csvText(header, rows), { filename, contentType: 'text/csv;charset=utf-8' });
    toast(t('CSV exported'));
  } catch {
    toast(t('Could not export the CSV'), 'error');
  }
}
