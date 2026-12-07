// Duplicate matching, CSV import review and field-by-field merge for contacts and companies.
// Pure functions: the screens call them on rows they already loaded, so the same code serves the
// future backend checks (see docs/business-hub-gaps.md, "CRM screens: backend plan").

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

export type Match<T> = { row: T; reasons: string[] };

export type ContactLike = { id?: string; full_name?: string | null; email?: string | null; phone?: string | null; whatsapp?: string | null };
export type AccountLike = { id?: string; legal_name?: string | null; trade_name?: string | null; tax_id?: string | null };

export function contactReasons(a: ContactLike, b: ContactLike): string[] {
  const out: string[] = [];
  if (a.email && b.email && a.email.trim().toLowerCase() === b.email.trim().toLowerCase()) out.push('mesmo e-mail');
  const pa = [phoneKey(a.phone), phoneKey(a.whatsapp)].filter(Boolean);
  const pb = [phoneKey(b.phone), phoneKey(b.whatsapp)].filter(Boolean);
  if (pa.some((p) => pb.includes(p))) out.push('mesmo telefone');
  if (fold(a.full_name) && fold(a.full_name) === fold(b.full_name)) out.push('mesmo nome');
  return out;
}

export function accountReasons(a: AccountLike, b: AccountLike): string[] {
  const out: string[] = [];
  if (digits(a.tax_id).length >= 11 && digits(a.tax_id) === digits(b.tax_id)) out.push('mesmo documento');
  const na = [companyName(a.legal_name), companyName(a.trade_name)].filter(Boolean);
  const nb = [companyName(b.legal_name), companyName(b.trade_name)].filter(Boolean);
  if (na.some((n) => nb.includes(n))) out.push('mesmo nome');
  return out;
}

function matches<T extends { id?: string }, C>(candidate: C, rows: T[], reasons: (a: C, b: T) => string[], ignoreId?: string): Match<T>[] {
  return rows.flatMap((row) => {
    if (ignoreId && row.id === ignoreId) return [];
    const r = reasons(candidate, row);
    return r.length ? [{ row, reasons: r }] : [];
  });
}
export const findContactMatches = <T extends ContactLike>(c: ContactLike, rows: T[], ignoreId?: string) => matches(c, rows, contactReasons, ignoreId);
export const findAccountMatches = <T extends AccountLike>(a: AccountLike, rows: T[], ignoreId?: string) => matches(a, rows, accountReasons, ignoreId);

/** Groups rows that match each other, directly or through a third row. */
// shortcut: compares every pair in the browser (fine for the 200 rows the lists load), move to the database past that.
export function duplicateGroups<T extends { id: string }>(rows: T[], reasons: (a: T, b: T) => string[]): { rows: T[]; reasons: string[] }[] {
  const parent = rows.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const why = new Map<number, Set<string>>();
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const r = reasons(rows[i], rows[j]);
      if (!r.length) continue;
      parent[find(j)] = find(i);
      const root = find(i);
      why.set(root, new Set([...(why.get(root) ?? []), ...r]));
    }
  }
  const byRoot = new Map<number, T[]>();
  rows.forEach((row, i) => byRoot.set(find(i), [...(byRoot.get(find(i)) ?? []), row]));
  return [...byRoot.entries()]
    .filter(([, g]) => g.length > 1)
    .map(([root, g]) => ({ rows: g, reasons: [...(why.get(root) ?? new Set([...why.entries()].flatMap(([, s]) => [...s])))] }));
}

// ---- CSV import ----

type FieldDef = { key: string; label: string; required?: boolean; aliases: string[] };
export const IMPORT_FIELDS: Record<ImportKind, FieldDef[]> = {
  contacts: [
    { key: 'full_name', label: 'Nome completo', required: true, aliases: ['nome', 'nome completo', 'contato', 'name', 'full name'] },
    { key: 'job_title', label: 'Cargo', aliases: ['cargo', 'funcao', 'job title'] },
    { key: 'email', label: 'E-mail', aliases: ['e-mail', 'email', 'mail'] },
    { key: 'phone', label: 'Telefone', aliases: ['telefone', 'fone', 'phone', 'celular'] },
    { key: 'whatsapp', label: 'WhatsApp', aliases: ['whatsapp', 'zap'] },
    { key: 'instagram_handle', label: 'Instagram', aliases: ['instagram', 'insta'] },
    { key: 'account', label: 'Empresa', aliases: ['empresa', 'company', 'razao social'] },
  ],
  companies: [
    { key: 'legal_name', label: 'Razão social ou nome', required: true, aliases: ['razao social', 'empresa', 'nome', 'legal name'] },
    { key: 'trade_name', label: 'Nome fantasia', aliases: ['nome fantasia', 'fantasia', 'trade name'] },
    { key: 'tax_id', label: 'CNPJ ou CPF', aliases: ['cnpj', 'cpf', 'documento', 'cnpj/cpf', 'tax id'] },
    { key: 'segment', label: 'Segmento', aliases: ['segmento', 'segment'] },
    { key: 'payment_terms', label: 'Condições de pagamento', aliases: ['pagamento', 'condicoes de pagamento', 'prazo'] },
    { key: 'city', label: 'Cidade', aliases: ['cidade', 'city'] },
  ],
};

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

export function reviewImport(
  kind: ImportKind,
  rows: Record<string, string>[],
  mapping: Record<string, string | null>,
  existing: (ContactLike & AccountLike)[],
): ImportReview[] {
  const label = (r: ContactLike & AccountLike) => (kind === 'contacts' ? r.full_name : r.trade_name || r.legal_name) ?? '';
  const seen: { line: number; values: Record<string, string> }[] = [];
  return rows.map((raw, i) => {
    const values: Record<string, string> = {};
    for (const [header, field] of Object.entries(mapping)) if (field && raw[header]?.trim()) values[field] = raw[header].trim();
    const line = i + 2;
    const issues: string[] = [];
    if (kind === 'contacts') {
      if (!values.full_name) issues.push('Informe o nome');
      if (values.email && !EMAIL.test(values.email)) issues.push('E-mail inválido');
      for (const f of ['phone', 'whatsapp'] as const) if (values[f] && digits(values[f]).length < 10) issues.push(`${f === 'phone' ? 'Telefone' : 'WhatsApp'} com poucos dígitos`);
    } else {
      if (!values.legal_name) issues.push('Informe a razão social ou o nome');
      if (values.tax_id && ![11, 14].includes(digits(values.tax_id).length)) issues.push('Documento deve ter 11 (CPF) ou 14 (CNPJ) dígitos');
    }
    if (issues.length) return { line, values, status: 'error', issues };

    const find = kind === 'contacts' ? findContactMatches(values, existing) : findAccountMatches(values, existing);
    const reasons = kind === 'contacts' ? contactReasons : accountReasons;
    const earlier = seen.find((s) => reasons(values, s.values).length);
    seen.push({ line, values });
    if (find[0]) {
      return { line, values, status: 'duplicate', issues: [`Já cadastrado: ${label(find[0].row)} (${find[0].reasons.join(', ')})`], existing: { id: find[0].row.id ?? '', label: label(find[0].row) } };
    }
    if (earlier) return { line, values, status: 'duplicate', issues: [`Repete a linha ${earlier.line} do arquivo`] };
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
export const CONTACT_MERGE_FIELDS: MergeField[] = [
  { key: 'full_name', label: 'Nome' },
  { key: 'job_title', label: 'Cargo' },
  { key: 'email', label: 'E-mail' },
  { key: 'phone', label: 'Telefone' },
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'instagram_handle', label: 'Instagram' },
  { key: 'owner_name', label: 'Responsável' },
];
export const ACCOUNT_MERGE_FIELDS: MergeField[] = [
  { key: 'legal_name', label: 'Razão social' },
  { key: 'trade_name', label: 'Nome fantasia' },
  { key: 'tax_id', label: 'Documento' },
  { key: 'segment', label: 'Segmento' },
  { key: 'status', label: 'Situação' },
  { key: 'payment_terms', label: 'Condições de pagamento' },
  { key: 'city', label: 'Cidade' },
  { key: 'owner_name', label: 'Responsável' },
];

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
