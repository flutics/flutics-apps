export type Status = 'healthy' | 'warning' | 'critical' | 'unknown';

export type Slug =
  | 'marketing' | 'sales' | 'billing' | 'purchasing' | 'inventory'
  | 'production' | 'shipping' | 'hr' | 'legal';

export type Health = { status: Status; score: number | null; alerts: number; critical: number; updatedMin: number | null };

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

const health = (status: Status, score: number | null, alerts = 0, critical = 0, updatedMin: number | null = 4): Health =>
  ({ status, score, alerts, critical, updatedMin });

const DEMO: Record<Slug, Health> = {
  marketing: health('warning', 90, 1, 0, 26 * 60),
  sales: health('critical', 40, 4, 1),
  billing: health('warning', 80, 2),
  purchasing: health('healthy', 100),
  inventory: health('critical', 60, 2, 1),
  production: health('healthy', 100),
  shipping: health('healthy', 100),
  hr: health('healthy', 100),
  legal: health('unknown', null, 0, 0, null),
};

// Open alerts that link two areas.
const DEMO_LINKS: [Slug, Slug][] = [['sales', 'inventory']];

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
  return worstFirst(items.filter((s) => s.critical > 0))[0]?.slug ?? 'marketing';
}

export function updatedText(min: number | null) {
  if (min === null) return 'Não conectado';
  return min < 60 ? `Atualizado há ${min} min` : `Atualizado há ${Math.floor(min / 60)} h`;
}

export function alertText(n: number) {
  return n === 0 ? 'Sem alertas' : n === 1 ? '1 alerta' : `${n} alertas`;
}

export function describe(s: Subsystem) {
  if (s.score === null) return `${s.label}, ${STATUS_LABEL[s.status].toLowerCase()}, não conectado`;
  return `${s.label}, ${STATUS_LABEL[s.status].toLowerCase()}, pontuação ${s.score}, ${alertText(s.alerts).toLowerCase()}`;
}

/** The only data entry point for screens; the live source replaces this body. */
export function getOverview() {
  const subsystems: Subsystem[] = NODES.map((n) => ({ ...n, ...DEMO[n.slug] }));
  return { subsystems, links: DEMO_LINKS, summary: summarize(subsystems), updatedMin: 4, demo: true };
}
