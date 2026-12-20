import { files, toast } from '@flutics/sdk';
import { toCsv } from '../flutics-ui';

export function csvText(header: string[], rows: unknown[][]): string {
  return toCsv(header, rows);
}

export async function exportCsv(filename: string, header: string[], rows: unknown[][]) {
  try {
    await files.save(csvText(header, rows), { filename, contentType: 'text/csv;charset=utf-8' });
    toast('CSV exportado');
  } catch {
    toast('Não foi possível exportar o CSV', 'error');
  }
}