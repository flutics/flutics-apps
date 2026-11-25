import { files, saveFile } from '@flutics/sdk';

/** Minimal PDF 1.4 writer for tabular exports (no external deps). */
export function buildSimplePdf(title: string, headers: string[], rows: string[][]): Uint8Array {
  const lines: string[] = [title, ''];
  lines.push(headers.join(' | '));
  lines.push('-'.repeat(72));
  for (const row of rows) {
    lines.push(row.join(' | '));
  }
  const text = lines.join('\n').slice(0, 12000);

  const objects: string[] = [];
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  objects.push(
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
  );
  const stream = `BT /F1 10 Tf 40 750 Td 12 TL (${escapePdf(text)}) Tj ET`;
  objects.push(`4 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`);
  objects.push('5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');

  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(body.length);
    body += obj;
  }
  const xrefStart = body.length;
  body += `xref\n0 ${objects.length + 1}\n`;
  body += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return new TextEncoder().encode(body);
}

function escapePdf(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').replace(/\r?\n/g, ') Tj T* (');
}

export async function savePdf(filename: string, title: string, headers: string[], rows: string[][]): Promise<void> {
  const bytes = buildSimplePdf(title, headers, rows);
  const opts = { filename, contentType: 'application/pdf' };
  try {
    await files.save(bytes, opts);
  } catch {
    await saveFile(bytes, opts);
  }
}