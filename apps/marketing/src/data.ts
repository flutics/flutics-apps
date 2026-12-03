// Placeholder data shaped like the queries in flutics.yaml. Swap `getMarketing()` for useQuery calls later.
import dayjs from 'dayjs';
import { day, type Config, type Item, type Stage } from './kit/workspace';

export const OWNERS = ['Marina Costa', 'Rafael Nunes', 'Bianca Lopes', 'Thiago Prado', 'Júlia Ferraz'];

export const CHANNELS = [
  { key: 'instagram', label: 'Instagram', color: '#E4407F' },
  { key: 'google', label: 'Google Ads', color: '#4C8DF6' },
  { key: 'email', label: 'E-mail', color: '#F4B740' },
  { key: 'whatsapp', label: 'WhatsApp', color: '#2FBF71' },
  { key: 'feira', label: 'Feiras', color: '#A78BFA' },
] as const;
type Channel = (typeof CHANNELS)[number]['key'];
export const channel = (k: Channel) => CHANNELS.find((c) => c.key === k)!;

export const STAGES: Stage[] = [
  { key: 'ideia', label: 'Ideia', color: '#8B95A5' },
  { key: 'briefing', label: 'Briefing', color: '#4C8DF6' },
  { key: 'producao', label: 'Produção', color: '#F4B740', wip: 4 },
  { key: 'aprovacao', label: 'Aprovação', color: '#A78BFA', wip: 3 },
  { key: 'no_ar', label: 'No ar', color: '#2FBF71' },
];

export const DEFAULT_CONFIG: Config = { widgets: {}, density: 'comfortable', stages: STAGES, fields: [{ key: 'f_publico', label: 'Público-alvo', type: 'text' }] };

export interface Campaign { id: string; name: string; channel: Channel; stage: string; start: number; end: number; budget: number; spent: number; leads: number; owner: string; flag?: 'high' }

// start/end are day offsets from today so the demo always looks current.
export const CAMPAIGNS: Campaign[] = [
  { id: 'c1', name: 'Coleção Aurora — lançamento', channel: 'instagram', stage: 'no_ar', start: -10, end: 18, budget: 1800000, spent: 1240000, leads: 412, owner: OWNERS[0] },
  { id: 'c2', name: 'Pendentes para arquitetos', channel: 'google', stage: 'no_ar', start: -24, end: 30, budget: 3200000, spent: 1980000, leads: 286, owner: OWNERS[1] },
  { id: 'c3', name: 'Newsletter — projetos do mês', channel: 'email', stage: 'no_ar', start: -6, end: 55, budget: 420000, spent: 96000, leads: 138, owner: OWNERS[2] },
  { id: 'c4', name: 'Catálogo no WhatsApp', channel: 'whatsapp', stage: 'producao', start: 6, end: 40, budget: 650000, spent: 0, leads: 0, owner: OWNERS[3], flag: 'high' },
  { id: 'c5', name: 'Feira Expo Revestir', channel: 'feira', stage: 'producao', start: 22, end: 26, budget: 4800000, spent: 1650000, leads: 0, owner: OWNERS[0], flag: 'high' },
  { id: 'c6', name: 'Remarketing — carrinho de orçamento', channel: 'google', stage: 'aprovacao', start: 12, end: 52, budget: 900000, spent: 0, leads: 0, owner: OWNERS[1] },
  { id: 'c7', name: 'Bastidores da fábrica', channel: 'instagram', stage: 'briefing', start: 30, end: 62, budget: 520000, spent: 0, leads: 0, owner: OWNERS[4] },
  { id: 'c8', name: 'Reativação de clientes inativos', channel: 'email', stage: 'ideia', start: 44, end: 68, budget: 280000, spent: 0, leads: 0, owner: OWNERS[2] },
];

export const items = (): Item[] => CAMPAIGNS.map((c) => ({
  id: c.id, title: c.name, stage: c.stage, owner: c.owner, due: day(c.stage === 'no_ar' ? c.end : c.start), amount: c.budget, flag: c.flag,
  sub: `${dayjs().add(c.start, 'day').format('DD/MM')} a ${dayjs().add(c.end, 'day').format('DD/MM')}`,
  tags: [channel(c.channel).label], progress: c.budget ? Math.round((c.spent / c.budget) * 100) : 0,
  fields: { Canal: channel(c.channel).label, 'Leads gerados': c.leads, 'Investido': `R$ ${(c.spent / 100).toLocaleString('pt-BR')}` },
  log: [{ at: dayjs().add(-3, 'day').format('DD/MM HH:mm'), text: 'Briefing aprovado' }, { at: dayjs().add(-9, 'day').format('DD/MM HH:mm'), text: 'Criado' }],
}));

// Deterministic wave so screenshots are stable.
const wave = (base: number, amp: number, phase: number, n = 12) =>
  Array.from({ length: n }, (_, i) => Math.round(base + i * (amp / 6) + Math.sin(i * 1.1 + phase) * amp));

export const WEEKS = Array.from({ length: 12 }, (_, i) => dayjs().add(i - 11, 'week').startOf('week').format('DD/MM'));
export const LEADS_BY_CHANNEL = {
  instagram: wave(46, 14, 0), google: wave(34, 9, 1.6), email: wave(18, 6, 3), whatsapp: wave(22, 8, 4.2), feira: [0, 0, 0, 62, 0, 0, 0, 0, 38, 0, 0, 0],
};
export const total = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const WEEKLY_LEADS = WEEKS.map((_, i) => Object.values(LEADS_BY_CHANNEL).reduce((a, s) => a + s[i], 0));

export const CPL = [
  { label: 'WhatsApp', value: 1840, note: '4 leads/dia' }, { label: 'E-mail', value: 2120 }, { label: 'Instagram', value: 3460 },
  { label: 'Google Ads', value: 6910 }, { label: 'Feiras', value: 21500, note: 'inclui estande' },
];
export const FUNNEL = [
  { label: 'Alcance', value: 184000 }, { label: 'Cliques', value: 9120 }, { label: 'Leads', value: 1236 }, { label: 'Orçamentos', value: 318 }, { label: 'Pedidos', value: 74 },
];
export const HEAT_COLS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
export const HEAT = [
  { label: 'Instagram', cells: [38, 44, 41, 52, 57, 33, 24] }, { label: 'Google Ads', cells: [41, 48, 46, 44, 39, 12, 8] },
  { label: 'E-mail', cells: [22, 31, 18, 12, 9, 2, 1] }, { label: 'WhatsApp', cells: [26, 28, 31, 29, 33, 21, 14] },
];

export const KPIS = {
  leads: { value: total(WEEKLY_LEADS.slice(-4)), delta: 12.4, spark: WEEKLY_LEADS },
  spend: { value: 5460000, delta: 6.1, spark: wave(120, 30, 2).map((v) => v * 1000) },
  cpl: { value: 4418, delta: -8.3, spark: wave(52, 9, 5).reverse() },
  roas: { value: 4.6, delta: 14.2, spark: wave(36, 8, 0.4) },
};
