import { files, toast } from '@flutics/sdk';
import { toCsv } from '../flutics-ui';

export async function exportCsv(filename: string, header: string[], rows: unknown[][]) {
  try {
    await files.save(toCsv(header, rows), { filename, contentType: 'text/csv' });
    toast('CSV exportado');
  } catch {
    toast('Não foi possível exportar o CSV', 'error');
  }
}
