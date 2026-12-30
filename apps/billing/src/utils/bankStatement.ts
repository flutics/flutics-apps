import { t } from '../i18n';
export type ParsedLine = {
  dedupe_key: string;
  fitid?: string;
  date: string;
  description: string;
  amount_minor: number;
  currency: 'BRL';
};

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '');
}

function normalizedDescription(raw: string): string {
  const t = stripAccents(raw.toLowerCase()).replace(/\s+/g, ' ').trim();
  return t.length > 80 ? t.slice(0, 80) : t;
}

function dedupeKey(
  fitid: string | undefined,
  date: string,
  amount_minor: number,
  description: string,
  occurrence: number,
): string {
  const suffix = `|${date}|${amount_minor}|${normalizedDescription(description)}|${occurrence}`;
  const head = fitid ?? '';
  if (head.length + suffix.length <= 240) return head + suffix;
  return head.slice(0, Math.max(0, 240 - suffix.length)) + suffix;
}

/** Integer cents from a decimal string (optional sign, BR or US grouping). */
export function parseAmountToMinor(raw: string): number | null {
  let s = raw.trim().replace(/^R\$\s*/i, '').trim();
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) {
    neg = true;
    s = s.slice(1, -1).trim();
  } else if (s.endsWith('-')) {
    neg = true;
    s = s.slice(0, -1).trim();
  } else if (s.startsWith('-')) {
    neg = true;
    s = s.slice(1).trim();
  } else if (s.startsWith('+')) {
    s = s.slice(1).trim();
  }
  s = s.replace(/^R\$\s*/i, '').replace(/\s/g, '');
  let intPart = s;
  let frac = '';
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    if (lastComma > lastDot) {
      intPart = s.slice(0, lastComma).replace(/\./g, '');
      frac = s.slice(lastComma + 1);
    } else {
      intPart = s.slice(0, lastDot).replace(/,/g, '');
      frac = s.slice(lastDot + 1);
    }
  } else if (lastComma >= 0) {
    const after = s.slice(lastComma + 1);
    if (after.length <= 2) {
      intPart = s.slice(0, lastComma).replace(/\./g, '');
      frac = after;
    } else {
      if (!/^\d{1,3}([.,]\d{3})+$/.test(s)) return null; // must be a valid thousands grouping
      intPart = s.replace(/,/g, '');
    }
  } else if (lastDot >= 0) {
    const after = s.slice(lastDot + 1);
    if (after.length <= 2) {
      intPart = s.slice(0, lastDot).replace(/,/g, '');
      frac = after;
    } else {
      if (!/^\d{1,3}([.,]\d{3})+$/.test(s)) return null; // must be a valid thousands grouping
      intPart = s.replace(/\./g, '');
    }
  } else {
    intPart = s.replace(/[.,]/g, '');
  }
  if (!/^\d*$/.test(intPart) || (frac && !/^\d*$/.test(frac))) return null;
  const minor = BigInt(intPart || '0') * 100n + BigInt((frac + '00').slice(0, 2));
  const n = Number(minor);
  if (!Number.isSafeInteger(n)) return null;
  return neg ? -n : n;
}

function validIso(y: string, m: string, d: string): string | null {
  const dt = new Date(`${y}-${m}-${d}T00:00:00Z`);
  const iso = `${y}-${m}-${d}`;
  return Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== iso ? null : iso;
}

function parseDateField(raw: string): string | null {
  const s = raw.trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return validIso(iso[1], iso[2], iso[3]);
  const br = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (br) {
    const d = br[1].padStart(2, '0');
    const m = br[2].padStart(2, '0');
    let y = br[3];
    if (y.length === 2) y = (Number(y) > 50 ? '19' : '20') + y;
    return validIso(y, m, d);
  }
  return null;
}

function parseCsvRows(text: string): { headers: string[]; rows: { cells: string[]; line: number }[]; errors: string[] } {
  const errors: string[] = [];
  const lines = text.split(/\r?\n/).filter((l, i, a) => l.length > 0 || i < a.length - 1);
  if (!lines.length) return { headers: [], rows: [], errors: [t('Empty file.')] };
  const headerLine = lines[0];
  let delim = ';';
  const semi = (headerLine.match(/;/g) ?? []).length;
  const comma = (headerLine.match(/,/g) ?? []).length;
  if (comma > semi) delim = ',';

  const parseLine = (line: string, lineNo: number): string[] | null => {
    const out: string[] = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) {
        if (c === '"') {
          if (line[i + 1] === '"') {
            cur += '"';
            i++;
          } else q = false;
        } else cur += c;
      } else if (c === '"') q = true;
      else if (c === delim) {
        out.push(cur);
        cur = '';
      } else cur += c;
    }
    out.push(cur);
    if (q) {
      errors.push(t('Line {{line}}: unclosed quotes.', { line: lineNo }));
      return null;
    }
    return out;
  };

  const headers = parseLine(headerLine, 1);
  if (!headers) return { headers: [], rows: [], errors };
  const norm = (h: string) => stripAccents(h.toLowerCase().trim());
  const rows: { cells: string[]; line: number }[] = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const r = parseLine(lines[i], i + 1);
    if (r) rows.push({ cells: r, line: i + 1 });
  }
  return { headers: headers.map(norm), rows, errors };
}

function headerIndex(headers: string[], names: string[]): number {
  for (const n of names) {
    const i = headers.indexOf(n);
    if (i >= 0) return i;
  }
  return -1;
}

function assignDedupeKeys(lines: Omit<ParsedLine, 'dedupe_key'>[]): ParsedLine[] {
  const tally = new Map<string, number>();
  return lines.map((l) => {
    const fit = l.fitid ?? '';
    const base = `${fit}|${l.date}|${l.amount_minor}|${normalizedDescription(l.description)}`;
    const n = tally.get(base) ?? 0;
    tally.set(base, n + 1);
    return { ...l, dedupe_key: dedupeKey(l.fitid, l.date, l.amount_minor, l.description, n) };
  });
}

function parseCsv(text: string): { lines: ParsedLine[]; errors: string[] } {
  const { headers, rows, errors } = parseCsvRows(text);
  if (!headers.length && errors.length) return { lines: [], errors };

  const iDate = headerIndex(headers, ['data', 'date']);
  const iDesc = headerIndex(headers, [
    t('description'),
    'descricao',
    t('history'),
    'historico',
    'memo',
    t('release'),
    'lancamento',
    'description',
  ]);
  const iVal = headerIndex(headers, ['valor', 'amount']);
  const iCred = headerIndex(headers, [t('credit'), 'credito']);
  const iDeb = headerIndex(headers, [t('debit'), 'debito']);

  if (iDate < 0 || iDesc < 0 || (iVal < 0 && iCred < 0 && iDeb < 0)) {
    return { lines: [], errors: [...errors, t('Unrecognized CSV header (date, description and value).')] };
  }

  const parsed: Omit<ParsedLine, 'dedupe_key'>[] = [];
  for (const { cells: row, line: lineNo } of rows) {
    const dateRaw = row[iDate] ?? '';
    const date = parseDateField(dateRaw);
    if (!date) {
      errors.push(t('Line {{line}}: invalid date "{{date}}".', { line: lineNo, date: dateRaw }));
      continue;
    }
    const description = (row[iDesc] ?? '').trim() || '—';
    let amount_minor: number | null = null;
    if (iVal >= 0) {
      amount_minor = parseAmountToMinor(row[iVal] ?? '');
    } else {
      const credRaw = iCred >= 0 ? (row[iCred] ?? '').trim() : '';
      const debRaw = iDeb >= 0 ? (row[iDeb] ?? '').trim() : '';
      const cred = credRaw ? parseAmountToMinor(credRaw) : null;
      const debParsed = debRaw ? parseAmountToMinor(debRaw) : null;
      if ((credRaw && cred === null) || (debRaw && debParsed === null)) {
        amount_minor = null;
      } else if (cred !== null && cred !== 0 && debParsed !== null && debParsed !== 0) {
        errors.push(t('Line {{line}}: credit and debit filled on the same line.', { line: lineNo }));
        continue;
      } else if (cred !== null && cred !== 0) {
        amount_minor = Math.abs(cred);
      } else if (debParsed !== null && debParsed !== 0) {
        amount_minor = debParsed > 0 ? -debParsed : debParsed;
      } else if (cred !== null || debParsed !== null) {
        amount_minor = 0;
      }
    }
    if (amount_minor === null) {
      errors.push(t('Line {{line}}: invalid amount.', { line: lineNo }));
      continue;
    }
    if (amount_minor === 0) continue;
    parsed.push({ fitid: undefined, date, description, amount_minor, currency: 'BRL' });
  }
  return { lines: assignDedupeKeys(parsed), errors };
}

function ofxTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}>([^<\\r\\n]+)`, 'i');
  const m = block.match(re);
  return m ? m[1].trim() : '';
}

function ofxDate(raw: string): string | null {
  const m = raw.match(/^(\d{4})(\d{2})(\d{2})/);
  if (!m) return null;
  return validIso(m[1], m[2], m[3]);
}

function parseOfx(text: string): { lines: ParsedLine[]; errors: string[] } {
  const errors: string[] = [];
  const upper = text.toUpperCase();
  if (!upper.includes('<OFX') || !upper.includes('<STMTTRN>')) {
    return { lines: [], errors: [t('OFX file not recognized.')] };
  }
  const cur = ofxTag(text, 'CURDEF');
  if (cur && cur.toUpperCase() !== 'BRL') return { lines: [], errors: [t('Currency {{currency}} not supported; BRL only.', { currency: cur })] };
  const blocks = text.split(/<STMTTRN>/i).slice(1);
  const parsed: Omit<ParsedLine, 'dedupe_key'>[] = [];
  for (let bi = 0; bi < blocks.length; bi++) {
    const block = blocks[bi];
    const fitid = ofxTag(block, 'FITID');
    const dt = ofxDate(ofxTag(block, 'DTPOSTED'));
    const memo = ofxTag(block, 'MEMO');
    const name = ofxTag(block, 'NAME');
    const description = memo || name || '—';
    const amtRaw = ofxTag(block, 'TRNAMT');
    const amount_minor = parseAmountToMinor(amtRaw);
    const lineNo = bi + 1;
    if (!dt) {
      errors.push(t('OFX entry {{line}}: invalid date.', { line: lineNo }));
      continue;
    }
    if (amount_minor === null) {
      errors.push(t('OFX entry {{line}}: invalid amount.', { line: lineNo }));
      continue;
    }
    if (amount_minor === 0) continue;
    parsed.push({ fitid: fitid || undefined, date: dt, description, amount_minor, currency: 'BRL' });
  }
  return { lines: assignDedupeKeys(parsed), errors };
}

export function decodeBankFile(bytes: ArrayBuffer): string {
  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  if (!utf8.includes('\uFFFD')) return utf8;
  try {
    return new TextDecoder('windows-1252').decode(bytes);
  } catch {
    return utf8;
  }
}

export function parseBankStatement(text: string, filename?: string): { lines: ParsedLine[]; errors: string[] } {
  const body = stripBom(text);
  const name = (filename ?? '').toLowerCase();
  const looksOfx =
    name.endsWith('.ofx') ||
    body.toUpperCase().includes('<OFX') ||
    (body.toUpperCase().includes('<STMTTRN>') && !body.includes(';') && !body.split('\n')[0]?.includes(','));
  if (looksOfx) return parseOfx(body);
  return parseCsv(body);
}