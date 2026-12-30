import { t } from './i18n';

export type Status = 'healthy' | 'warning' | 'critical' | 'unknown';

export type Slug =
  | 'sales' | 'billing' | 'purchasing' | 'inventory'
  | 'production' | 'shipping';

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
  get healthy() { return t('Healthy'); },
  get warning() { return t('Warning'); },
  get critical() { return t('Critical'); },
  get unknown() { return t('Unknown'); },
};

type Node = Omit<Subsystem, keyof Health>;

const node = (slug: Slug, label: string, short: string, group: string, color: string, app: string): Node => ({
  slug,
  get label() { return t(label); },
  get short() { return t(short); },
  get group() { return t(group); },
  color,
  get app() { return t(app); },
});

// Ring order, clockwise from the top.
export const NODES: Node[] = [
  node('billing', 'Billing', 'Billing', 'Finance', '#8A7543', 'Billing'),
  node('sales', 'Sales & support', 'Sales', 'Commercial', '#3157C9', 'Sales'),
  node('inventory', 'Inventory', 'Inventory', 'Operations', '#2D746B', 'Inventory'),
  node('purchasing', 'Purchasing', 'Purchasing', 'Operations', '#C0508B', 'Inventory'),
  node('production', 'Production', 'Production', 'Operations', '#8C5A3C', 'Production'),
  node('shipping', 'Shipping', 'Shipping', 'Operations', '#477A9E', 'Shipping'),
];

export const FLOWS: { from: Slug; to: Slug; both?: boolean }[] = [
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
    bandLabel: { healthy: t('Stable'), warning: t('Warning'), critical: t('Critical'), unknown: t('Unknown') }[band],
    known: scores.length,
    total: items.length,
    partial: scores.length < items.length,
    alerts: items.reduce((a, s) => a + s.alerts, 0),
    critical: items.reduce((a, s) => a + s.critical, 0),
  };
}

const RANK: Record<Status, number> = { critical: 0, warning: 1, unknown: 2, healthy: 3 };

export function worstFirst(items: Subsystem[]) {
  return [...items].sort((a, b) => RANK[a.status] - RANK[b.status] || (a.score ?? 101) - (b.score ?? 101));
}

export function defaultSelection(items: Subsystem[]): Slug {
  return worstFirst(items.filter((s) => s.critical > 0))[0]?.slug ?? items.find((s) => s.score !== null)?.slug ?? 'sales';
}

export function updatedText(s: Health) {
  if (s.locked) return t('No access');
  if (s.score === null) return t('No response');
  const min = s.updatedMin;
  if (min === null) return t('Nothing open');
  if (min < 60) return t('Last change {{n}} min ago', { n: min });
  return min < 48 * 60 ? t('Last change {{n}} h ago', { n: Math.floor(min / 60) }) : t('Last change {{n}} d ago', { n: Math.floor(min / 1440) });
}

export function alertText(n: number) {
  return n === 0 ? t('No alerts') : n === 1 ? t('1 alert') : t('{{n}} alerts', { n });
}

export function stateText(s: Health) {
  return s.locked ? t('No access') : s.score === null ? t('No response') : STATUS_LABEL[s.status];
}

export function describe(s: Subsystem) {
  if (s.score === null) return t('{{area}}, {{state}}', { area: s.label, state: stateText(s).toLowerCase() });
  return t('{{area}}, {{status}}, score {{score}}, {{alerts}}', {
    area: s.label,
    status: STATUS_LABEL[s.status].toLowerCase(),
    score: s.score,
    alerts: alertText(s.alerts).toLowerCase(),
  });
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
    if (s.fires.crit) out.push({ key: `${s.slug}-overdue`, slug: s.slug, status: 'critical', text: stock ? t('{{n}} out of stock or shortage', { n: c.overdue }) : t('{{n}} overdue', { n: c.overdue }), area: s.label, since: updatedText(s) });
    if (s.fires.warn) out.push({ key: `${s.slug}-soon`, slug: s.slug, status: 'warning', text: stock ? t('{{n}} low on stock', { n: c.dueSoon }) : t('{{n}} due within 3 days', { n: c.dueSoon }), area: s.label, since: updatedText(s) });
    return out;
  });
}
