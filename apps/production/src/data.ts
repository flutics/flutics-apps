// Placeholder data shaped like the queries in flutics.yaml. Swap `items()` and the exports for useQuery calls later.
import { day, type Config, type Item, type Stage } from './kit/workspace';
import dayjs from 'dayjs';

export const OWNERS = ['Carlos Menezes', 'Patrícia Duarte', 'Anderson Silva', 'Luciana Prado', 'Diego Ramos'];

export const STAGES: Stage[] = [
  { key: 'planejada', label: 'Planejada', color: '#8B95A5' },
  { key: 'separacao', label: 'Separação de material', color: '#4C8DF6' },
  { key: 'producao', label: 'Em produção', color: '#F2A33A', wip: 5 },
  { key: 'inspecao', label: 'Inspeção', color: '#A78BFA', wip: 3 },
  { key: 'concluida', label: 'Concluída', color: '#2FBF71' },
  { key: 'cancelada', label: 'Cancelada', color: '#98A2B3' }, // target of cancel_for_order_v1
];
export const DEFAULT_CONFIG: Config = { widgets: {}, density: 'comfortable', stages: STAGES, fields: [{ key: 'f_lote', label: 'Lote da matéria-prima', type: 'text' }] };

export type StationStatus = 'running' | 'setup' | 'down' | 'idle';
export interface Station { id: string; name: string; status: StationStatus; oee?: number; op?: string; product?: string; done?: number; plan?: number; note?: string }

export const STATIONS: Station[] = [
  { id: 's1', name: 'Corte a laser', status: 'running', oee: 86, op: 'OP-0412', product: 'Pendente Aurora 40', done: 312, plan: 400 },
  { id: 's2', name: 'Dobra', status: 'running', oee: 79, op: 'OP-0409', product: 'Arandela Prisma', done: 168, plan: 240 },
  { id: 's3', name: 'Solda', status: 'down', oee: 52, op: 'OP-0407', product: 'Lustre Órbita 8L', done: 22, plan: 60, note: 'Parada: troca de eletrodo · 18 min' },
  { id: 's4', name: 'Banho e pintura', status: 'running', oee: 91, op: 'OP-0405', product: 'Plafon Lunar', done: 530, plan: 600 },
  { id: 's5', name: 'Montagem', status: 'setup', oee: 73, op: 'OP-0414', product: 'Pendente Aurora 60', done: 0, plan: 180, note: 'Setup de gabarito' },
  { id: 's6', name: 'Embalagem', status: 'idle', oee: 64, note: 'Aguardando peças da montagem' },
];

const o = (i: number) => OWNERS[i % OWNERS.length];
export const items = (): Item[] => ([
  { id: 'w1', title: 'OP-0415 · Arandela Prisma', sub: '320 un · linha 2', stage: 'planejada', owner: o(1), due: day(9), amount: 3840000, progress: 0, tags: ['Dobra'] },
  { id: 'w2', title: 'OP-0416 · Plafon Lunar 30', sub: '800 un · linha 1', stage: 'planejada', owner: o(3), due: day(12), amount: 6400000, progress: 0, tags: ['Pintura'], flag: 'low' },
  { id: 'w3', title: 'OP-0414 · Pendente Aurora 60', sub: '180 un · bancada A', stage: 'separacao', owner: o(0), due: day(4), amount: 7200000, progress: 0, tags: ['Montagem'], flag: 'high' },
  { id: 'w4', title: 'OP-0412 · Pendente Aurora 40', sub: '400 un · linha 1', stage: 'producao', owner: o(0), due: day(2), amount: 9600000, progress: 78, tags: ['Corte'] },
  { id: 'w5', title: 'OP-0409 · Arandela Prisma', sub: '240 un · linha 2', stage: 'producao', owner: o(2), due: day(1), amount: 2880000, progress: 70, tags: ['Dobra'] },
  { id: 'w6', title: 'OP-0407 · Lustre Órbita 8L', sub: '60 un · bancada B', stage: 'producao', owner: o(2), due: day(-1), amount: 11400000, progress: 37, tags: ['Solda'], flag: 'high' },
  { id: 'w7', title: 'OP-0405 · Plafon Lunar', sub: '600 un · linha 1', stage: 'producao', owner: o(3), due: day(0), amount: 7200000, progress: 88, tags: ['Pintura'] },
  { id: 'w8', title: 'OP-0402 · Spot Trilho 12W', sub: '1.000 un', stage: 'inspecao', owner: o(4), due: day(0), amount: 5000000, progress: 96, tags: ['Qualidade'] },
  { id: 'w9', title: 'OP-0398 · Pendente Cúpula', sub: '150 un', stage: 'inspecao', owner: o(4), due: day(-2), amount: 4500000, progress: 100, tags: ['Qualidade'] },
  { id: 'w10', title: 'OP-0391 · Luminária de mesa Arco', sub: '300 un', stage: 'concluida', owner: o(1), due: day(-3), amount: 4200000, progress: 100, tags: ['Montagem'] },
  { id: 'w11', title: 'OP-0388 · Arandela Prisma', sub: '200 un', stage: 'concluida', owner: o(0), due: day(-5), amount: 2400000, progress: 100, tags: ['Dobra'] },
] as Item[]).map((i) => ({ ...i, log: [{ at: dayjs().add(-2, 'day').format('DD/MM HH:mm'), text: 'Material reservado no estoque' }, { at: dayjs().add(-6, 'day').format('DD/MM HH:mm'), text: 'Criado' }] }));

const wave = (base: number, amp: number, phase: number, n = 10) => Array.from({ length: n }, (_, i) => Math.round(base + Math.sin(i * 0.9 + phase) * amp + (i % 5 === 0 ? -amp : 0)));
// Last ten working days; weekends would only draw empty valleys.
const WORKDAYS = Array.from({ length: 20 }, (_, i) => dayjs().add(-i, 'day')).filter((d) => d.day() % 6 !== 0).slice(0, 10).reverse();
export const DAYS = WORKDAYS.map((d) => d.format('DD/MM'));
export const PLAN = DAYS.map(() => 1180);
export const ACTUAL = PLAN.map((p, i) => Math.round(p * (0.86 + Math.sin(i * 1.3) * 0.08 + (i === 9 ? -0.12 : 0))));
export const DOWNTIME = [
  { label: 'Troca de ferramenta', value: 212 }, { label: 'Falta de material', value: 168 }, { label: 'Manutenção corretiva', value: 131 }, { label: 'Setup', value: 96 }, { label: 'Ajuste de qualidade', value: 54 },
];
export const OEE_COLS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const oeeHeat = (stations: Station[]) => stations.filter((s) => s.oee !== undefined)
  .map((s) => ({ label: s.name, cells: wave(s.oee!, 8, STATIONS.findIndex((x) => x.id === s.id), 6).map((v) => Math.max(30, Math.min(98, v))) }));
export const SCRAP = wave(3, 1, 2).map((v) => Math.max(1, v) / 1);
export const KPIS = {
  today: { value: ACTUAL[9], delta: -4.2, spark: ACTUAL },
  oee: { value: 77.5, delta: 2.3, spark: wave(74, 4, 1) },
  scrap: { value: 2.8, delta: -0.6, spark: SCRAP },
  late: { value: 2, delta: 100, spark: [0, 1, 0, 1, 1, 2, 2] },
};
