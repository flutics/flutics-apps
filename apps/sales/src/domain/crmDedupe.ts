import { t } from '../i18n';
// CSV import review, duplicate grouping and field-by-field merge for contacts and companies.
// Matching against saved records happens on the server (sales_contact_matches / sales_account_matches);
// the reason rules below only compare rows of the same file, and mirror the SQL so both agree.
import { SEGMENT_LABEL } from '../utils/labels';
import { localizedList } from '../flutics-ui';

export type ImportKind = 'contacts' | 'companies';
type Row = Record<string, unknown>;

const fold = (s: string | null | undefined) =>
  (s ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const digits = (s: string | null | undefined) => (s ?? '').replace(/\D/g, '');
// Company names compare without the legal suffix ("Ltda", "S.A.", "ME").
const companyName = (s: string | null | undefined) => fold(s).replace(/\b(ltda|sa|s a|me|epp|eireli)\b/g, '').replace(/\s+/g, ' ').trim();
const phoneKey = (s: string | null | undefined) => {
  const d = digits(s);
  return d.length >= 10 ? d.slice(-10) : '';
};

export type ContactLike = { id?: string; full_name?: string | null; email?: string | null; phone?: string | null; whatsapp?: string | null };
export type AccountLike = { id?: string; legal_name?: string | null; trade_name?: string | null; tax_id?: string | null };

export function contactReasons(a: ContactLike, b: ContactLike): string[] {
  const out: string[] = [];
  if (a.email && b.email && a.email.trim().toLowerCase() === b.email.trim().toLowerCase()) out.push(t('same email'));
  const pa = [phoneKey(a.phone), phoneKey(a.whatsapp)].filter(Boolean);
  const pb = [phoneKey(b.phone), phoneKey(b.whatsapp)].filter(Boolean);
  if (pa.some((p) => pb.includes(p))) out.push(t('same phone'));
  if (fold(a.full_name) && fold(a.full_name) === fold(b.full_name)) out.push(t('same name'));
  return out;
}

export function accountReasons(a: AccountLike, b: AccountLike): string[] {
  const out: string[] = [];
  if (digits(a.tax_id).length >= 11 && digits(a.tax_id) === digits(b.tax_id)) out.push(t('same document'));
  const na = [companyName(a.legal_name), companyName(a.trade_name)].filter(Boolean);
  const nb = [companyName(b.legal_name), companyName(b.trade_name)].filter(Boolean);
  if (na.some((n) => nb.includes(n))) out.push(t('same name'));
  return out;
}

/** A pair as the server lists it: the two records side by side and why they look alike. */
export type DuplicatePair<T> = { a: T; b: T; reasons: string[] };

/** Groups pairs that share a record, so three copies of one person show as one group. */
export function groupPairs<T extends { id: string }>(pairs: DuplicatePair<T>[]): { rows: T[]; reasons: string[] }[] {
  const rows = new Map<string, T>();
  const parent = new Map<string, string>();
  const find = (id: string): string => {
    const p = parent.get(id) ?? id;
    if (p === id) return id;
    const root = find(p);
    parent.set(id, root);
    return root;
  };
  for (const { a, b } of pairs) {
    for (const r of [a, b]) if (!rows.has(r.id)) rows.set(r.id, r);
    parent.set(find(b.id), find(a.id));
  }
  const groups = new Map<string, { rows: T[]; reasons: string[] }>();
  for (const [id, row] of rows) {
    const g = groups.get(find(id)) ?? { rows: [], reasons: [] };
    g.rows.push(row);
    groups.set(find(id), g);
  }
  for (const { a, reasons } of pairs) {
    const g = groups.get(find(a.id))!;
    for (const r of reasons) if (!g.reasons.includes(r)) g.reasons.push(r);
  }
  return [...groups.values()];
}

/**
 * After merging two records of a group of three or more, the others may no longer match the kept record
 * (the merge can drop the value they shared with the duplicate). Returns the kept record as the server now
 * holds it followed by the rest, so the user can finish the group instead of losing it.
 */
export function carryOver<T extends { id: string }>(rows: T[], keep: T, dropId: string, pickedFromDrop: Partial<T>): T[] {
  const rest = rows.filter((r) => r.id !== keep.id && r.id !== dropId);
  return rest.length ? [{ ...keep, ...pickedFromDrop }, ...rest] : [];
}

// ---- CSV import ----

type FieldDef = { key: string; label: string; required?: boolean; aliases: string[] };
export const IMPORT_FIELDS: Record<ImportKind, FieldDef[]> = localizedList({
  contacts: [
    { key: 'full_name', label: 'Full name', required: true, aliases: ['nome', 'nome completo', 'contato', 'name', 'full name'] },
    { key: 'job_title', label: 'Job title', aliases: ['cargo', 'funcao', 'função', 'job title'] },
    { key: 'email', label: 'E-mail', aliases: ['e-mail', 'email', 'mail'] },
    { key: 'phone', label: 'Phone', aliases: ['telefone', 'fone', 'phone', 'celular'] },
    { key: 'whatsapp', label: 'WhatsApp', aliases: ['whatsapp', 'zap'] },
    { key: 'instagram_handle', label: 'Instagram', aliases: ['instagram', 'insta'] },
    { key: 'account', label: 'Company', aliases: ['empresa', 'company', 'razao social', 'razão social'] },
  ],
  companies: [
    { key: 'legal_name', label: 'Legal name or company name', required: true, aliases: ['razao social', 'razão social', 'empresa', 'nome', 'legal name', 'company name'] },
    { key: 'trade_name', label: 'Trade name', aliases: ['nome fantasia', 'fantasia', 'trade name'] },
    { key: 'tax_id', label: 'CNPJ or CPF', aliases: ['cnpj', 'cpf', 'documento', 'cnpj/cpf', 'tax id'] },
    { key: 'segment', label: 'Segment', aliases: ['segmento', 'segment'] },
    { key: 'payment_terms', label: 'Payment terms', aliases: ['pagamento', 'condicoes de pagamento', 'condições de pagamento', 'prazo', 'payment terms'] },
    { key: 'city', label: 'City', aliases: ['cidade', 'city'] },
  ],
});

/** CSV header → field key (null = ignore). Each field is taken by the first header that matches it. */
export function suggestMapping(headers: string[], kind: ImportKind): Record<string, string | null> {
  const taken = new Set<string>();
  return Object.fromEntries(
    headers.map((h) => {
      const field = IMPORT_FIELDS[kind].find((f) => !taken.has(f.key) && f.aliases.some((a) => fold(a) === fold(h)));
      if (field) taken.add(field.key);
      return [h, field?.key ?? null];
    }),
  );
}

export type ImportStatus = 'ok' | 'duplicate' | 'error';
export type ImportReview = {
  line: number; // 2 = first data row, as a spreadsheet shows it
  values: Record<string, string>;
  status: ImportStatus;
  issues: string[];
  /** Existing record the row duplicates; absent when it repeats an earlier row of the file. */
  existing?: { id: string; label: string };
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Saved record a row repeats, as the server's import_*_matches queries report it. */
export type KnownMatch = { id: string; label: string; reasons: string[] };

// Accepts the segment's saved value or its label, in any case or accent. Built per call so it follows the current locale.
const segmentByName = () => new Map(Object.entries(SEGMENT_LABEL).flatMap(([key, label]) => [[fold(key), key], [fold(label), key]] as const));

export function reviewImport(
  kind: ImportKind,
  rows: Record<string, string>[],
  mapping: Record<string, string | null>,
  known: Record<number, KnownMatch> = {},
): ImportReview[] {
  const seen: { line: number; values: Record<string, string> }[] = [];
  const segments = kind === 'companies' ? segmentByName() : null;
  return rows.map((raw, i) => {
    const values: Record<string, string> = {};
    for (const [header, field] of Object.entries(mapping)) if (field && raw[header]?.trim()) values[field] = raw[header].trim();
    const line = i + 2;
    const issues: string[] = [];
    if (kind === 'contacts') {
      if (!values.full_name) issues.push(t('Enter the name'));
      if (values.email && !EMAIL.test(values.email)) issues.push(t('Invalid e-mail'));
      for (const f of ['phone', 'whatsapp'] as const) if (values[f] && digits(values[f]).length < 10) issues.push(t('{{field}} with too few digits', { field: f === 'phone' ? t('Phone') : 'WhatsApp' }));
    } else {
      if (!values.legal_name) issues.push(t('Enter the company name or name'));
      if (values.tax_id && ![11, 14].includes(digits(values.tax_id).length)) issues.push(t('Document must have 11 (CPF) or 14 (CNPJ) digits'));
      if (values.segment) {
        const key = segments!.get(fold(values.segment));
        if (key) values.segment = key;
        else issues.push(t('Unknown segment'));
      }
    }
    if (issues.length) return { line, values, status: 'error', issues };

    const reasons = kind === 'contacts' ? contactReasons : accountReasons;
    const earlier = seen.find((s) => reasons(values, s.values).length);
    seen.push({ line, values });
    const match = known[line];
    if (match) return { line, values, status: 'duplicate', issues: [t('Already registered: {{label}} ({{reasons}})', { label: match.label, reasons: match.reasons.join(', ') })], existing: { id: match.id, label: match.label } };
    if (earlier) return { line, values, status: 'duplicate', issues: [t('Repeats line {{line}} of the file', { line: earlier.line })] };
    return { line, values, status: 'ok', issues: [] };
  });
}

export type ImportDecision = 'skip' | 'update' | 'create';
/** What the result screen reports: duplicates follow the user's choice, errors are never imported. */
export function importTotals(review: ImportReview[], decisions: Record<number, ImportDecision>) {
  const t = { created: 0, updated: 0, skipped: 0, errors: 0 };
  for (const r of review) {
    if (r.status === 'error') t.errors++;
    else if (r.status === 'ok') t.created++;
    else {
      const d = decisions[r.line] ?? 'skip';
      // Only a row that matches a saved record can update it.
      if (d === 'create') t.created++;
      else if (d === 'update' && r.existing) t.updated++;
      else t.skipped++;
    }
  }
  return t;
}

// ---- merge ----

export type MergeField = { key: string; label: string };
export const CONTACT_MERGE_FIELDS: MergeField[] = localizedList([
  { key: 'full_name', label: 'Name' },
  { key: 'job_title', label: 'Job title' },
  { key: 'email', label: 'E-mail' },
  { key: 'phone', label: 'Phone' },
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'instagram_handle', label: 'Instagram' },
]);
export const ACCOUNT_MERGE_FIELDS: MergeField[] = localizedList([
  { key: 'legal_name', label: 'Legal name' },
  { key: 'trade_name', label: 'Trade name' },
  { key: 'tax_id', label: 'Document' },
  { key: 'segment', label: 'Segment' },
  { key: 'status', label: 'Status' },
  { key: 'payment_terms', label: 'Payment terms' },
]);

const has = (v: unknown) => v != null && String(v).trim() !== '';
export type Pick = 'a' | 'b';

/** Prefers the kept record (a); falls back to b where a is empty. */
export function defaultPicks(fields: MergeField[], a: Row, b: Row): Record<string, Pick> {
  return Object.fromEntries(fields.map((f) => [f.key, has(a[f.key]) || !has(b[f.key]) ? 'a' : 'b']));
}
export const isConflict = (f: MergeField, a: Row, b: Row) => has(a[f.key]) && has(b[f.key]) && String(a[f.key]).trim() !== String(b[f.key]).trim();

export function mergeRecords(fields: MergeField[], a: Row, b: Row, picks: Record<string, Pick>): Record<string, string | null> {
  return Object.fromEntries(fields.map((f) => [f.key, (((picks[f.key] === 'b' ? b : a)[f.key] as string | null | undefined) ?? null)]));
}

/** What the server must change on the kept record: only the values taken from the duplicate. */
export function pickedFromDuplicate(fields: MergeField[], b: Row, picks: Record<string, Pick>): Record<string, string> {
  return Object.fromEntries(fields.filter((f) => picks[f.key] === 'b' && has(b[f.key])).map((f) => [f.key, String(b[f.key])]));
}
