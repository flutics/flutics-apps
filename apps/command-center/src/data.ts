export type Status = 'healthy' | 'warning' | 'critical' | 'unknown';

export type Slug =
  | 'marketing' | 'sales' | 'billing' | 'purchasing' | 'inventory'
  | 'production' | 'shipping' | 'hr' | 'legal';

export type Counts = { active: number; overdue: number; dueSoon: number };

export type Health = {
  status: Status; score: number | null; alerts: number; critical: number; updatedMin: number | null;
  counts: Counts | null; locked: boolean;
  /** Which of the area's rules fire; both false when the rule is off or nothing reaches its limit. */
  fires: { crit: boolean; warn: boolean };
};

/** One row of the `rules` query with scope central: how many items turn an area to warning or critical. */
export type Rule = { subsystem: string | null; warn: number | null; crit: number | null; enabled: boolean };

/** One row of the `area_health` query. visible=false means no access, never zero. */
export type HealthRow = {
  slug: Slug; visible: boolean; active: number | null; overdue: number | null; due_soon: number | null; updated_at: string | null;
};

export type Subsystem = Health & { slug: Slug; label: string; short: string; group: string; color: string; app: string };

export const STATUS_LABEL: Record<Status, string> = {
  healthy: 'Saudável',
  warning: 'Atenção',
  critical: 'Crítico',
  unknown: 'Desconhecido',
};

type Node = Omit<Subsystem, keyof Health>;

const node = (slug: Slug, label: string, short: string, group: string, color: string, app: string): Node =>
  ({ slug, label, short, group, color, app });

// Ring order, clockwise from the top.
export const NODES: Node[] = [
  node('marketing', 'Marketing', 'Marketing', 'Comercial', '#6D5BD0', 'Marketing'),
  node('sales', 'Vendas e atendimento', 'Vendas', 'Comercial', '#3157C9', 'Vendas'),
  node('billing', 'Faturamento', 'Faturamento', 'Financeiro', '#8A7543', 'Faturamento'),
  node('purchasing', 'Compras', 'Compras', 'Operações', '#C0508B', 'Estoque'),
  node('inventory', 'Estoque', 'Estoque', 'Operações', '#2D746B', 'Estoque'),
  node('production', 'Produção', 'Produção', 'Operações', '#8C5A3C', 'Produção'),
  node('shipping', 'Expedição', 'Expedição', 'Operações', '#477A9E', 'Expedição'),
  node('hr', 'Pessoas', 'Pessoas', 'Pessoas e jurídico', '#7A5A8C', 'Pessoas'),
  node('legal', 'Jurídico', 'Jurídico', 'Pessoas e jurídico', '#5E7A3A', 'Jurídico'),
];

export const FLOWS: { from: Slug; to: Slug; both?: boolean }[] = [
  { from: 'marketing', to: 'sales' },
  { from: 'sales', to: 'billing' },
  { from: 'sales', to: 'inventory' },
  { from: 'purchasing', to: 'inventory', both: true },
  { from: 'inventory', to: 'production' },
  { from: 'production', to: 'shipping' },
];

const UNKNOWN: Health = { status: 'unknown', score: null, alerts: 0, critical: 0, updatedMin: null, counts: null, locked: false, fires: { crit: false, warn: false } };

// Two rules per area, read from the stored rules: items overdue reach critical, items due within three days reach warning.
// Without a stored rule the limit is one item.
function health(row: HealthRow | undefined, now: number, rule?: Rule): Health {
  if (!row) return UNKNOWN;
  if (!row.visible || row.active === null) return { ...UNKNOWN, locked: !row.visible };
  const counts = { active: row.active, overdue: row.overdue ?? 0, dueSoon: row.due_soon ?? 0 };
  const on = rule?.enabled ?? true;
  const critical = on && counts.overdue >= (rule?.crit ?? 1) ? 1 : 0;
  const warning = on && counts.dueSoon >= (rule?.warn ?? 1) ? 1 : 0;
  return {
    status: critical ? 'critical' : warning ? 'warning' : 'healthy',
    score: 100 - 30 * critical - 10 * warning,
    alerts: critical + warning,
    critical,
    updatedMin: row.updated_at ? Math.max(0, Math.floor((now - Date.parse(row.updated_at)) / 60000)) : null,
    counts,
    locked: false,
    fires: { crit: critical === 1, warn: warning === 1 },
  };
}

export function summarize(items: Subsystem[]) {
  const scores = items.flatMap((s) => (s.score === null ? [] : [s.score]));
  const index = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
  const band: Status = index === null ? 'unknown' : index >= 90 ? 'healthy' : index >= 70 ? 'warning' : 'critical';
  return {
    index,
    band,
    bandLabel: { healthy: 'Estável', warning: 'Atenção', critical: 'Crítica', unknown: 'Desconhecida' }[band],
    known: scores.length,
    total: items.length,
    partial: scores.length < 6,
    alerts: items.reduce((a, s) => a + s.alerts, 0),
    critical: items.reduce((a, s) => a + s.critical, 0),
  };
}

const RANK: Record<Status, number> = { critical: 0, warning: 1, unknown: 2, healthy: 3 };

export function worstFirst(items: Subsystem[]) {
  return [...items].sort((a, b) => RANK[a.status] - RANK[b.status] || (a.score ?? 101) - (b.score ?? 101));
}

export function defaultSelection(items: Subsystem[]): Slug {
  return worstFirst(items.filter((s) => s.critical > 0))[0]?.slug ?? items.find((s) => s.score !== null)?.slug ?? 'marketing';
}

export function updatedText(s: Health) {
  if (s.locked) return 'Sem acesso';
  if (s.score === null) return 'Sem resposta';
  const min = s.updatedMin;
  if (min === null) return 'Nada em aberto';
  if (min < 60) return `Última mudança há ${min} min`;
  return min < 48 * 60 ? `Última mudança há ${Math.floor(min / 60)} h` : `Última mudança há ${Math.floor(min / 1440)} d`;
}

export function alertText(n: number) {
  return n === 0 ? 'Sem alertas' : n === 1 ? '1 alerta' : `${n} alertas`;
}

export function stateText(s: Health) {
  return s.locked ? 'Sem acesso' : s.score === null ? 'Sem resposta' : STATUS_LABEL[s.status];
}

export function describe(s: Subsystem) {
  if (s.score === null) return `${s.label}, ${stateText(s).toLowerCase()}`;
  return `${s.label}, ${STATUS_LABEL[s.status].toLowerCase()}, pontuação ${s.score}, ${alertText(s.alerts).toLowerCase()}`;
}

export function toOverview(rows: HealthRow[], now = Date.now(), rules: Rule[] = []) {
  const subsystems: Subsystem[] = NODES.map((n) => ({ ...n, ...health(rows.find((r) => r.slug === n.slug), now, rules.find((r) => r.subsystem === n.slug)) }));
  return { subsystems, summary: summarize(subsystems) };
}

export type Overview = ReturnType<typeof toOverview>;

export interface AlertRow { key: string; slug: Slug; status: Status; text: string; area: string; since: string }

/** One alert per rule that fires in an area: overdue is critical, due within three days is a warning, within the stored limits. */
export function alertRows(subsystems: Subsystem[]): AlertRow[] {
  return worstFirst(subsystems).flatMap((s) => {
    const c = s.counts;
    if (!c) return [];
    const out: AlertRow[] = [];
    // Estoque counts stock alerts, not dates: stockouts are critical, low stock is a warning.
    const stock = s.slug === 'inventory';
    if (s.fires.crit) out.push({ key: `${s.slug}-overdue`, slug: s.slug, status: 'critical', text: stock ? `${c.overdue} com falta ou ruptura` : `${c.overdue} em atraso`, area: s.label, since: updatedText(s) });
    if (s.fires.warn) out.push({ key: `${s.slug}-soon`, slug: s.slug, status: 'warning', text: stock ? `${c.dueSoon} com estoque baixo` : `${c.dueSoon} vencem em até 3 dias`, area: s.label, since: updatedText(s) });
    return out;
  });
}
