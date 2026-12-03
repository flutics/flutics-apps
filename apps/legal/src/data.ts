// Placeholder data shaped like the queries in flutics.yaml. Swap the exports for useQuery calls later.
import dayjs from 'dayjs';
import { day, type Config, type Item, type Stage } from './kit/workspace';

export const OWNERS = ['Beatriz Machado', 'Henrique Vaz', 'Leonor Quintela'];

export const STAGES: Stage[] = [
  { key: 'rascunho', label: 'Rascunho', color: '#8B95A5' },
  { key: 'revisao', label: 'Em revisão', color: '#4C8DF6', wip: 4 },
  { key: 'assinatura', label: 'Aguardando assinatura', color: '#F4B740' },
  { key: 'vigente', label: 'Vigente', color: '#2FBF71' },
  { key: 'encerrado', label: 'Encerrado', color: '#98A2B3' },
];
export const MATTER_STAGES: Stage[] = [
  { key: 'andamento', label: 'Em andamento', color: '#4C8DF6' },
  { key: 'audiencia', label: 'Audiência marcada', color: '#F4B740' },
  { key: 'acordo', label: 'Em acordo', color: '#A78BFA' },
  { key: 'encerrado', label: 'Encerrado', color: '#98A2B3' },
];
export const DEFAULT_CONFIG: Config = { widgets: {}, density: 'comfortable', stages: STAGES, fields: [{ key: 'f_gestor', label: 'Gestor do contrato', type: 'text' }] };

export type Risk = 'low' | 'medium' | 'high';
export const RISK: Record<Risk, { label: string; color: string }> = {
  low: { label: 'Baixo', color: '#3DDC97' }, medium: { label: 'Médio', color: '#FFD479' }, high: { label: 'Alto', color: '#FF7A80' },
};
export const KINDS = ['Fornecimento', 'Serviços', 'Locação', 'Sigilo'] as const;
export type Kind = (typeof KINDS)[number];

export interface Contract { id: string; title: string; party: string; kind: Kind; endIn: number; notice: number; value: number; risk: Risk; auto: boolean; owner: string }
export const CONTRACTS: Contract[] = [
  { id: 'g1', title: 'Aço inoxidável', party: 'Metalúrgica Vale', kind: 'Fornecimento', endIn: 22, notice: 30, value: 48000000, risk: 'high', auto: true, owner: OWNERS[0] },
  { id: 'g2', title: 'Vidros temperados', party: 'Cristal Sul', kind: 'Fornecimento', endIn: 74, notice: 45, value: 22000000, risk: 'medium', auto: false, owner: OWNERS[1] },
  { id: 'g3', title: 'Transporte dedicado', party: 'Rodonaves', kind: 'Serviços', endIn: 48, notice: 30, value: 36000000, risk: 'low', auto: true, owner: OWNERS[2] },
  { id: 'g4', title: 'Contabilidade externa', party: 'Alvim & Sócios', kind: 'Serviços', endIn: 120, notice: 60, value: 9600000, risk: 'low', auto: true, owner: OWNERS[0] },
  { id: 'g5', title: 'Licença do ERP', party: 'Nexa Sistemas', kind: 'Serviços', endIn: 35, notice: 60, value: 18000000, risk: 'medium', auto: true, owner: OWNERS[1] },
  { id: 'g6', title: 'Galpão 2', party: 'Imobiliária Torres', kind: 'Locação', endIn: 160, notice: 90, value: 84000000, risk: 'medium', auto: false, owner: OWNERS[2] },
  { id: 'g7', title: 'Empilhadeiras', party: 'Lift Rental', kind: 'Locação', endIn: 58, notice: 30, value: 13000000, risk: 'low', auto: true, owner: OWNERS[0] },
  { id: 'g8', title: 'NDA — Arq. Helena Prado', party: 'Helena Prado Arquitetura', kind: 'Sigilo', endIn: 12, notice: 0, value: 0, risk: 'low', auto: false, owner: OWNERS[1] },
  { id: 'g9', title: 'NDA — Hotel Atlântico', party: 'Atlântico Hotéis', kind: 'Sigilo', endIn: 95, notice: 0, value: 0, risk: 'low', auto: false, owner: OWNERS[2] },
];
export const noticeIn = (c: Contract) => c.endIn - c.notice;

const base = (c: Contract): Item => ({
  id: c.id, title: `${c.title} · ${c.party}`, sub: `${c.kind} · vence em ${dayjs().add(c.endIn, 'day').format('DD/MM/YYYY')}`, stage: 'vigente', owner: c.owner,
  due: day(c.endIn), amount: c.value || undefined, tags: [c.kind, `Risco ${RISK[c.risk].label.toLowerCase()}`], flag: c.risk === 'high' ? 'high' : undefined,
  fields: { Contraparte: c.party, 'Renovação automática': c.auto ? 'Sim' : 'Não', 'Aviso prévio': c.notice ? `${c.notice} dias` : '—' },
  log: [{ at: dayjs().add(-40, 'day').format('DD/MM HH:mm'), text: 'Assinado por ambas as partes' }],
});
export const contracts = (): Item[] => [
  ...CONTRACTS.map(base),
  { id: 'g10', title: 'Fornecimento de LED · Optix', sub: 'Fornecimento · minuta v3', stage: 'revisao', owner: OWNERS[1], due: day(5), amount: 31000000, tags: ['Fornecimento'], log: [{ at: dayjs().add(-2, 'day').format('DD/MM HH:mm'), text: 'Cláusula de reajuste em discussão' }] },
  { id: 'g11', title: 'Representação comercial · Sul', sub: 'Serviços · minuta v1', stage: 'rascunho', owner: OWNERS[0], due: day(14), tags: ['Serviços'] },
  { id: 'g12', title: 'Aditivo de prazo · Rodonaves', sub: 'Serviços · aditivo 2', stage: 'assinatura', owner: OWNERS[2], due: day(3), amount: 4000000, tags: ['Serviços'], flag: 'high' },
  { id: 'g13', title: 'Locação de veículo · Frota Sul', sub: 'Locação · encerrado', stage: 'encerrado', owner: OWNERS[0], due: day(-20), amount: 5400000, tags: ['Locação'] },
] as Item[];

const m = (id: string, title: string, court: string, stage: string, owner: number, hearing: number | null, exp: number): Item => ({
  id, title, sub: court, stage, owner: OWNERS[owner], due: hearing === null ? undefined : day(hearing), amount: exp,
  fields: { Vara: court, Natureza: title.includes('trabalhista') ? 'Trabalhista' : title.includes('Consumidor') ? 'Consumidor' : 'Cível' },
  log: [{ at: dayjs().add(-30, 'day').format('DD/MM HH:mm'), text: 'Distribuído' }],
});
export const matters = (): Item[] => [
  m('m1', 'Ação trabalhista · ex-soldador', '3ª Vara do Trabalho', 'audiencia', 0, 6, 8500000),
  m('m2', 'Consumidor · avaria em transporte', 'Juizado Especial Cível', 'andamento', 1, null, 1200000),
  m('m3', 'Cobrança · cliente Obra Torre Sul', '2ª Vara Cível', 'andamento', 2, 40, 26800000),
  m('m4', 'Marca · notificação extrajudicial', 'Extrajudicial', 'acordo', 0, null, 3000000),
  m('m5', 'Fiscal · auto de infração ICMS', 'Delegacia Fiscal', 'andamento', 1, 18, 9400000),
  m('m6', 'Consumidor · pendente trincado', 'Juizado Especial Cível', 'encerrado', 2, null, 600000),
];

export const OBLIGATIONS = [
  { id: 'o1', title: 'Enviar aviso de não renovação · Aço inoxidável', due: -8, owner: OWNERS[0] },
  { id: 'o2', title: 'Renovar certidão negativa federal', due: 3, owner: OWNERS[1] },
  { id: 'o3', title: 'Atualizar procuração do despachante', due: 9, owner: OWNERS[2] },
  { id: 'o4', title: 'Protocolar defesa · auto de infração ICMS', due: 12, owner: OWNERS[1] },
];

export const QUARTERS = ['T1', 'T2', 'T3', 'T4', 'T1', 'T2', 'T3', 'T4'];
export const EXPOSURE = [41, 44, 52, 49, 58, 61, 57, 63].map((v) => v * 100000);
export const BY_KIND = KINDS.map((k) => ({ label: k, value: CONTRACTS.filter((c) => c.kind === k).reduce((a, c) => a + c.value, 0) }));
export const RISK_COLS = ['Baixo', 'Médio', 'Alto'];
export const RISK_HEAT = KINDS.map((k) => ({ label: k, cells: (['low', 'medium', 'high'] as Risk[]).map((r) => CONTRACTS.filter((c) => c.kind === k && c.risk === r).length) }));
export const KPIS = {
  active: { value: 24, delta: 4.3, spark: [19, 20, 21, 21, 22, 23, 24] },
  expiring: { value: CONTRACTS.filter((c) => c.endIn <= 90).length, delta: undefined, spark: [3, 4, 4, 5, 6, 6, 7] },
  value: { value: CONTRACTS.reduce((a, c) => a + c.value, 0), delta: 7.8, spark: EXPOSURE },
  matters: { value: 5, delta: undefined, spark: [4, 4, 5, 5, 6, 5, 5] },
};
