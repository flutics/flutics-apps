import { files, saveFile } from '@flutics/sdk';

function escapeCell(v: unknown): string {
  const s = v == null ? '' : String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];
  return lines.join('\r\n');
}

export async function saveCsv(filename: string, headers: string[], rows: unknown[][]): Promise<void> {
  const body = buildCsv(headers, rows);
  const bytes = new TextEncoder().encode(body);
  const opts = { filename, contentType: 'text/csv;charset=utf-8' };
  try {
    await files.save(bytes, opts);
  } catch {
    await saveFile(bytes, opts);
  }
}