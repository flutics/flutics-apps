// Row shapes returned by the queries in flutics.yaml, plus the mappings that turn them into board items and charts.
import dayjs from 'dayjs';
import type { BoardApi } from './kit/backend';

export const CHANNELS = [
  { key: 'instagram', label: 'Instagram', color: '#E4407F' },
  { key: 'google', label: 'Google Ads', color: '#4C8DF6' },
  { key: 'email', label: 'E-mail', color: '#F4B740' },
  { key: 'whatsapp', label: 'WhatsApp', color: '#2FBF71' },
  { key: 'feira', label: 'Feiras', color: '#A78BFA' },
  { key: 'outro', label: 'Outros', color: '#8B95A5' },
] as const;
export type Channel = (typeof CHANNELS)[number]['key'];
export const channel = (k: string) => CHANNELS.find((c) => c.key === k) ?? CHANNELS[CHANNELS.length - 1];

// bigint columns can arrive as strings.
const n = (v: unknown) => Number(v ?? 0);

export interface CampaignRow {
  id: string; title: string; stage: string; owner: string | null; owner_name: string | null; due_date: string | null; amount_minor: number | string;
  flag: 'high' | 'normal' | 'low'; custom: Record<string, string> | null; channel: Channel; start_date: string | null; end_date: string | null;
  spent_minor: number | string; leads: number;
}

const pctSpent = (r: CampaignRow) => (n(r.amount_minor) ? Math.round((n(r.spent_minor) / n(r.amount_minor)) * 100) : 0);

export const campaignApi: BoardApi<CampaignRow> = {
  list: 'campaigns_list',
  listArgs: { limit: 500 },
  create: 'create_campaign',
  move: 'move_campaign',
  patch: 'update_campaign',
  events: { query: 'campaigns_events_list', idArg: 'campaign_id' },
  toItem: (r) => ({
    id: r.id, title: r.title, stage: r.stage, owner: r.owner_name ?? undefined, ownerId: r.owner ?? undefined, due: r.due_date ?? undefined,
    amount: n(r.amount_minor) || undefined, flag: r.flag === 'normal' ? undefined : r.flag,
    sub: r.start_date && r.end_date ? `${dayjs(r.start_date).format('DD/MM')} a ${dayjs(r.end_date).format('DD/MM')}` : undefined,
    tags: [channel(r.channel).label], progress: pctSpent(r),
    fields: { Canal: channel(r.channel).label, 'Leads gerados': r.leads, Investido: `R$ ${(n(r.spent_minor) / 100).toLocaleString('pt-BR')}` },
    custom: r.custom ?? undefined,
  }),
  createArgs: (i, owner) => ({ title: i.title, stage: i.stage, owner, due_date: i.due, amount_minor: i.amount, client_ref: crypto.randomUUID() }),
  patchArgs: (p, owner) => ({ ...(p.owner !== undefined && { owner }), due_date: p.due, custom: p.custom }),
};

/** A campaign flight: `start` and `end` are day offsets from today. */
export interface Flight { id: string; name: string; channel: Channel; start: number; end: number; budget: number; spent: number }
export const toFlights = (rows: CampaignRow[], today = dayjs()): Flight[] => rows
  .filter((r) => r.start_date && r.end_date)
  .map((r) => ({
    id: r.id, name: r.title, channel: r.channel, budget: n(r.amount_minor), spent: n(r.spent_minor),
    start: dayjs(r.start_date).diff(today.startOf('day'), 'day'), end: dayjs(r.end_date).diff(today.startOf('day'), 'day'),
  }))
  .sort((a, b) => a.start - b.start);

export interface PerfRow { channel: Channel; spend_minor: number | string; impressions: number | string; clicks: number | string; leads: number | string; orders: number | string; cost_per_lead_minor: number | string | null }
export interface WeekRow { week: string; channel: Channel; leads: number | string }

export const sum = (rows: PerfRow[], k: 'spend_minor' | 'impressions' | 'clicks' | 'leads' | 'orders') => rows.reduce((a, r) => a + n(r[k]), 0);

/** Weekly lead totals per channel over the weeks present in the rows. */
export function weeklyLeads(rows: WeekRow[]) {
  const weeks = [...new Set(rows.map((r) => r.week))].sort();
  const series = (key: string) => weeks.map((w) => rows.filter((r) => r.week === w && r.channel === key).reduce((a, r) => a + n(r.leads), 0));
  return {
    labels: weeks.map((w) => dayjs(w).format('DD/MM')),
    byChannel: CHANNELS.map((c) => ({ ...c, data: series(c.key) })).filter((c) => c.data.some(Boolean)),
    total: weeks.map((w) => rows.filter((r) => r.week === w).reduce((a, r) => a + n(r.leads), 0)),
  };
}

export const costPerLead = (rows: PerfRow[]) => rows
  .filter((r) => r.cost_per_lead_minor !== null)
  .map((r) => ({ label: channel(r.channel).label, value: Math.round(n(r.cost_per_lead_minor)), color: channel(r.channel).color }))
  .sort((a, b) => a.value - b.value);

export const funnel = (rows: PerfRow[]) => [
  { label: 'Alcance', value: sum(rows, 'impressions') }, { label: 'Cliques', value: sum(rows, 'clicks') },
  { label: 'Leads', value: sum(rows, 'leads') }, { label: 'Pedidos', value: sum(rows, 'orders') },
];
