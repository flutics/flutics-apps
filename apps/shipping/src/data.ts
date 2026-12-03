// Placeholder data shaped like the queries in flutics.yaml. Swap `items()` and the exports for useQuery calls later.
import dayjs from 'dayjs';
import { day, type Config, type Item, type Stage } from './kit/workspace';

export const OWNERS = ['Fernanda Alves', 'Ricardo Moura', 'Camila Teixeira', 'Gustavo Reis'];

export const STAGES: Stage[] = [
  { key: 'separar', label: 'A separar', color: '#8B95A5' },
  { key: 'embalar', label: 'Embalando', color: '#4C8DF6', wip: 6 },
  { key: 'coleta', label: 'Aguardando coleta', color: '#F4B740' },
  { key: 'transito', label: 'Em trânsito', color: '#22A6C9' },
  { key: 'ocorrencia', label: 'Com ocorrência', color: '#E5484D' },
  { key: 'entregue', label: 'Entregue', color: '#2FBF71' },
];
export const DEFAULT_CONFIG: Config = { widgets: {}, density: 'comfortable', stages: STAGES, fields: [{ key: 'f_nf', label: 'Nota fiscal', type: 'text' }] };

export interface Departure { id: string; time: string; dest: string; uf: string; carrier: string; dock: string; code: string; status: 'loading' | 'ready' | 'boarding' | 'late'; volumes: number; delay?: number }
const at = (h: number, m: number) => dayjs().hour(h).minute(m).format('HH:mm');
export const DEPARTURES: Departure[] = [
  { id: 'd1', time: at(9, 30), dest: 'São Paulo', uf: 'SP', carrier: 'Jadlog', dock: 'Doca 1', code: 'EX-2210', status: 'boarding', volumes: 14 },
  { id: 'd2', time: at(10, 15), dest: 'Belo Horizonte', uf: 'MG', carrier: 'Braspress', dock: 'Doca 2', code: 'EX-2211', status: 'ready', volumes: 9 },
  { id: 'd3', time: at(11, 0), dest: 'Curitiba', uf: 'PR', carrier: 'Rodonaves', dock: 'Doca 2', code: 'EX-2214', status: 'loading', volumes: 22 },
  { id: 'd4', time: at(13, 30), dest: 'Rio de Janeiro', uf: 'RJ', carrier: 'Jadlog', dock: 'Doca 1', code: 'EX-2216', status: 'loading', volumes: 7 },
  { id: 'd5', time: at(14, 45), dest: 'Salvador', uf: 'BA', carrier: 'Braspress', dock: 'Doca 3', code: 'EX-2219', status: 'loading', volumes: 31 },
  { id: 'd6', time: at(16, 0), dest: 'Porto Alegre', uf: 'RS', carrier: 'Rodonaves', dock: 'Doca 3', code: 'EX-2221', status: 'late', volumes: 12, delay: 35 },
];

const TRACKING: Record<string, string> = { s7: 'BR1832040', s8: 'BP8820112' };
const c = (i: number) => OWNERS[i % OWNERS.length];
export const items = (): Item[] => ([
  { id: 'f1', title: 'EX-2226 · Marcenaria Pinho', sub: 'Rua das Acácias, 120 · Guarulhos, SP', stage: 'transito', owner: c(0), due: day(0), amount: 66000, tags: ['Frota própria', '3 vol.'], progress: 70 },
  { id: 'f2', title: 'EX-2227 · Loja Farol', sub: 'Av. Brasil, 845 · Osasco, SP', stage: 'coleta', owner: c(0), due: day(0), amount: 143000, tags: ['Frota própria', '8 vol.'] },
  { id: 's1', title: 'EX-2221 · Studio Lume', sub: 'Porto Alegre, RS · Rodonaves', stage: 'separar', owner: c(0), due: day(0), amount: 184000, tags: ['12 vol.'], flag: 'high' },
  { id: 's2', title: 'EX-2224 · Casa Brisa', sub: 'Florianópolis, SC · Jadlog', stage: 'separar', owner: c(1), due: day(1), amount: 96000, tags: ['4 vol.'] },
  { id: 's3', title: 'EX-2219 · Arq. Helena Prado', sub: 'Salvador, BA · Braspress', stage: 'embalar', owner: c(2), due: day(0), amount: 312000, tags: ['31 vol.'], progress: 60 },
  { id: 's4', title: 'EX-2216 · Decor Norte', sub: 'Rio de Janeiro, RJ · Jadlog', stage: 'embalar', owner: c(0), due: day(0), amount: 88000, tags: ['7 vol.'], progress: 85 },
  { id: 's5', title: 'EX-2214 · Rede Habitat', sub: 'Curitiba, PR · Rodonaves', stage: 'coleta', owner: c(3), due: day(0), amount: 241000, tags: ['22 vol.'] },
  { id: 's6', title: 'EX-2211 · Lumi Showroom', sub: 'Belo Horizonte, MG · Braspress', stage: 'coleta', owner: c(1), due: day(0), amount: 129000, tags: ['9 vol.'] },
  { id: 's7', title: 'EX-2203 · Villa Interiores', sub: 'Campinas, SP · Jadlog', stage: 'transito', owner: c(2), due: day(1), amount: 74000, tags: ['BR1832040'], progress: 55 },
  { id: 's8', title: 'EX-2198 · Hotel Atlântico', sub: 'Recife, PE · Braspress', stage: 'transito', owner: c(0), due: day(3), amount: 405000, tags: ['BP8820112'], progress: 30 },
  { id: 's9', title: 'EX-2195 · Obra Torre Sul', sub: 'Goiânia, GO · Rodonaves', stage: 'ocorrencia', owner: c(3), due: day(-2), amount: 268000, tags: ['Endereço não localizado'], flag: 'high' },
  { id: 's10', title: 'EX-2187 · Lar & Luz', sub: 'Santos, SP · Jadlog', stage: 'entregue', owner: c(1), due: day(-1), amount: 52000, tags: ['Entregue 14:20'] },
  { id: 's11', title: 'EX-2184 · Atelier Sol', sub: 'Vitória, ES · Braspress', stage: 'entregue', owner: c(2), due: day(-2), amount: 118000, tags: ['Entregue 09:05'] },
] as Item[]).map((i) => ({ ...i, custom: TRACKING[i.id] ? { tracking: TRACKING[i.id] } : undefined, log: [{ at: dayjs().add(-1, 'day').format('DD/MM HH:mm'), text: 'Nota fiscal emitida' }, { at: dayjs().add(-2, 'day').format('DD/MM HH:mm'), text: 'Pedido liberado para expedição' }] }));

// Last ten working days; weekends would only draw empty valleys.
const WORKDAYS = Array.from({ length: 20 }, (_, i) => dayjs().add(-i, 'day')).filter((d) => d.day() % 6 !== 0).slice(0, 10).reverse();
export const DAYS = WORKDAYS.map((d) => d.format('DD/MM'));
export const DISPATCHED = DAYS.map((_, i) => 34 + ((i * 7) % 11));
export const DELIVERED = DAYS.map((_, i) => 30 + ((i * 5) % 9));
export const CARRIERS = [
  { label: 'Jadlog', value: 96, note: '2,1 dias em média' }, { label: 'Braspress', value: 93, note: '3,4 dias' }, { label: 'Rodonaves', value: 84, note: '4,6 dias' }, { label: 'Retirada no balcão', value: 100 },
];
export const COST_KG = [{ label: 'Jadlog', value: 612 }, { label: 'Braspress', value: 548 }, { label: 'Rodonaves', value: 497 }, { label: 'Frota própria', value: 380 }];
export const DOCK_COLS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'];
export const DOCK_HEAT = [{ label: 'Doca 1', cells: [12, 15, 11, 14, 9] }, { label: 'Doca 2', cells: [8, 10, 14, 12, 13] }, { label: 'Doca 3', cells: [5, 7, 9, 11, 16] }];
export const FUNNEL = [{ label: 'Pedidos liberados', value: 412 }, { label: 'Embalados', value: 398 }, { label: 'Coletados', value: 391 }, { label: 'Entregues', value: 372 }];
export const KPIS = {
  today: { value: 95, delta: 8.2, spark: DISPATCHED.slice(-10) },
  transit: { value: 38, delta: 4.0, spark: [30, 34, 33, 36, 35, 38, 38] },
  ontime: { value: 93.4, delta: 1.8, spark: [90, 91, 92, 91, 93, 92, 93] },
  freight: { value: 5.62, delta: -3.1, spark: [6.1, 6.0, 5.9, 5.8, 5.9, 5.7, 5.6] },
};
