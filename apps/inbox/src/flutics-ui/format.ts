/** Pure helpers shared by app forms (no React, no SDK, so they unit-test directly). */

const exponent = (currency: string) => (['JPY', 'CLP'].includes(currency.toUpperCase()) ? 0 : 2);

export const toMinor = (major: number, currency = 'BRL') => Math.round(major * 10 ** exponent(currency));
export const fromMinor = (minor: number, currency = 'BRL') => Number(minor) / 10 ** exponent(currency);

/** pt-BR display for antd InputNumber formatter (major units); preserves raw `input` while typing. */
export function formatMoneyInput(value: string | number, precision: number, userTyping: boolean, input: string): string {
  if (userTyping) return input;
  if (value === '' || value == null) return '';
  if (value === '-') return '-';
  const n = typeof value === 'number' ? value : Number(String(value).replace(',', '.'));
  if (!Number.isFinite(n)) return String(value);
  return new Intl.NumberFormat('pt-BR', { minimumFractionDigits: precision, maximumFractionDigits: precision }).format(n);
}

/** Inverse of formatMoneyInput: numeric string with '.' decimal for antd parser. */
export function parseMoneyInput(display: string | undefined): string {
  let s = (display ?? '').replace(/[^\d,.\-]/g, '');
  if (s === '' || s === '-') return s;
  if (s.includes(',')) return s.replace(/\./g, '').replace(',', '.');
  if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) return s.replace(/\./g, '');
  return s;
}

/** Trims form values and turns blanks into null so an edit can clear a field. */
export function blankToNull<T extends Record<string, unknown>>(values: T): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(values).map(([k, v]) => {
      const t = typeof v === 'string' ? v.trim() : v;
      return [k, t === '' || t === undefined ? null : t];
    }),
  );
}

export function friendlyError(err: unknown): string {
  const e = err as { status?: number; message?: string } | null;
  const message = e?.message ?? '';
  if (e?.status === 0) return 'Sem conexão. Verifique a rede e tente de novo.';
  if (e?.status === 429) return 'Muitas tentativas em pouco tempo. Aguarde um minuto.';
  if (e?.status === 403 || /row-level security|permission denied/i.test(message)) return 'Você não tem permissão para fazer isso.';
  if (/duplicate key|unique constraint/i.test(message)) return 'Já existe um registro com esses dados.';
  return message || 'Não foi possível concluir. Tente de novo.';
}

/** CSV with BOM and `;` (what pt-BR spreadsheets open correctly); formulas are neutralised. */
export function toCsv(header: string[], rows: unknown[][]): string {
  const cell = (v: unknown) => {
    let s = v == null ? '' : String(v);
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + [header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
}

/** Parses `;` or `,` separated text with quotes into one object per row, keyed by lower-cased header. */
export function parseCsv(text: string): Record<string, string>[] {
  const src = text.replace(/^﻿/, '');
  const head = src.split(/\r?\n/, 1)[0] ?? '';
  const sep = head.split(';').length >= head.split(',').length ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) rows.push([...row, cell]);
  const [header, ...data] = rows.filter((r) => r.some((v) => v.trim() !== ''));
  if (!header) return [];
  const keys = header.map((h) => h.trim().toLowerCase());
  return data.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}
