// Row shapes returned by the queries in flutics.yaml, plus the mappings that turn them into board items and charts.
import dayjs from 'dayjs';
import type { BoardApi } from './kit/backend';
import type { Stage } from './kit/workspace';

export type Risk = 'low' | 'medium' | 'high';
export type Kind = 'supply' | 'service' | 'lease' | 'nda';

export const RISK: Record<Risk, { label: string; color: string }> = {
  low: { label: 'Baixo', color: '#3DDC97' }, medium: { label: 'Médio', color: '#FFD479' }, high: { label: 'Alto', color: '#FF7A80' },
};
export const KINDS: Kind[] = ['supply', 'service', 'lease', 'nda'];
export const KIND_LABEL: Record<Kind | 'other', string> = { supply: 'Fornecimento', service: 'Serviços', lease: 'Locação', nda: 'Sigilo', other: 'Outros' };
export const RISK_COLS = ['Baixo', 'Médio', 'Alto'];

/** Matters have no stages table: the board columns are the `status` enum. */
export const MATTER_STAGES: Stage[] = [
  { key: 'ongoing', label: 'Em andamento', color: '#4C8DF6' },
  { key: 'hearing', label: 'Audiência marcada', color: '#F4B740' },
  { key: 'settlement', label: 'Em acordo', color: '#A78BFA' },
  { key: 'closed', label: 'Encerrado', color: '#98A2B3' },
];

// bigint columns can arrive as strings.
const n = (v: unknown) => Number(v ?? 0);

export interface ContractRow {
  id: string; title: string; subtitle: string | null; stage: string; owner: string | null; owner_name: string | null; due_date: string | null;
  amount_minor: number | string; progress: number; flag: 'high' | 'normal' | 'low'; custom: Record<string, string> | null;
  counterparty: string | null; kind: Kind | 'other'; start_date: string | null; end_date: string | null; auto_renew: boolean; notice_days: number; risk: Risk;
}

export const contractApi: BoardApi<ContractRow> = {
  list: 'contracts_list',
  listArgs: { limit: 500 },
  create: 'create_contract',
  move: 'move_contract',
  patch: 'update_contract',
  events: { query: 'contracts_events_list', idArg: 'contract_id' },
  toItem: (r) => ({
    id: r.id,
    title: r.counterparty ? `${r.title} · ${r.counterparty}` : r.title,
    sub: [KIND_LABEL[r.kind], r.end_date && `vence em ${dayjs(r.end_date).format('DD/MM/YYYY')}`].filter(Boolean).join(' · '),
    stage: r.stage, owner: r.owner_name ?? undefined, ownerId: r.owner ?? undefined, due: r.due_date ?? undefined,
    amount: n(r.amount_minor) || undefined, progress: r.progress || undefined,
    tags: [KIND_LABEL[r.kind], `Risco ${RISK[r.risk].label.toLowerCase()}`],
    flag: r.flag === 'normal' ? undefined : r.flag,
    fields: { Contraparte: r.counterparty ?? '—', 'Renovação automática': r.auto_renew ? 'Sim' : 'Não', 'Aviso prévio': r.notice_days ? `${r.notice_days} dias` : '—' },
    custom: r.custom ?? undefined,
  }),
  createArgs: (i, owner) => ({ title: i.title, stage: i.stage, owner, due_date: i.due, amount_minor: i.amount, client_ref: crypto.randomUUID() }),
  patchArgs: (p, owner) => ({ ...(p.owner !== undefined && { owner }), due_date: p.due, custom: p.custom }),
};

export interface MatterRow {
  id: string; number: string | null; title: string; court: string | null; status: string; next_hearing: string | null;
  exposure_minor: number | string; owner: string | null; owner_name: string | null;
}

export const matterApi: BoardApi<MatterRow> = {
  list: 'matters_list',
  create: 'create_matter',
  move: 'update_matter',
  moveArgs: (status) => ({ status }),
  patch: 'update_matter',
  toItem: (r) => ({
    id: r.id, title: r.title, sub: r.court ?? undefined, stage: r.status, owner: r.owner_name ?? undefined, ownerId: r.owner ?? undefined,
    due: r.next_hearing ?? undefined, amount: n(r.exposure_minor) || undefined,
    fields: { Vara: r.court ?? '—', Número: r.number ?? '—' },
  }),
  createArgs: (i, owner) => ({ title: i.title, status: i.stage, owner, next_hearing: i.due, exposure_minor: i.amount }),
  patchArgs: (p, owner) => ({ ...(p.owner !== undefined && { owner }), next_hearing: p.due }),
};

export interface RadarRow {
  id: string; title: string; counterparty: string | null; kind: Kind | 'other'; days_left: number; notice_days: number;
  auto_renew: boolean; risk: Risk; amount_minor: number | string;
}
export interface ObligationRow { id: string; title: string; due_date: string; owner_name: string | null }

/** A contract on the expiry radar. */
export interface Contract { id: string; title: string; party: string; kind: Kind; endIn: number; notice: number; value: number; risk: Risk; auto: boolean }
// shortcut: the radar has one spoke per KINDS entry, so contracts of kind "other" are not drawn; add a spoke if they matter.
export const toContracts = (rows: RadarRow[]): Contract[] => rows
  .filter((r): r is RadarRow & { kind: Kind } => r.kind !== 'other')
  .map((r) => ({ id: r.id, title: r.title, party: r.counterparty ?? '', kind: r.kind, endIn: r.days_left, notice: r.notice_days, value: n(r.amount_minor), risk: r.risk, auto: r.auto_renew }));
export const noticeIn = (c: Contract) => c.endIn - c.notice;

const live = (rows: ContractRow[]) => rows.filter((r) => r.stage === 'vigente');
export const byKind = (rows: ContractRow[]) => KINDS.map((k) => ({ label: KIND_LABEL[k], value: live(rows).filter((r) => r.kind === k).reduce((a, r) => a + n(r.amount_minor), 0) }));
export const riskHeat = (rows: ContractRow[]) => KINDS.map((k) => ({
  label: KIND_LABEL[k], cells: (['low', 'medium', 'high'] as Risk[]).map((x) => live(rows).filter((r) => r.kind === k && r.risk === x).length),
}));

/** Value under contract at the end of each of the last `count` quarters, from the start and end dates. */
export function exposureByQuarter(rows: ContractRow[], count = 8, today = dayjs()) {
  const current = today.month(Math.floor(today.month() / 3) * 3).startOf('month');
  const quarters = Array.from({ length: count }, (_, i) => current.subtract(3 * (count - 1 - i), 'month').add(3, 'month').subtract(1, 'day'));
  return quarters.map((end) => ({
    label: `T${Math.floor(end.month() / 3) + 1}/${end.format('YY')}`,
    value: rows.filter((r) => r.stage !== 'rascunho' && r.start_date && dayjs(r.start_date).isBefore(end) && (!r.end_date || !dayjs(r.end_date).isBefore(end)))
      .reduce((a, r) => a + n(r.amount_minor), 0),
  }));
}

export const toDuty = (r: ObligationRow) => ({ id: r.id, title: r.title, due: r.due_date, owner: r.owner_name ?? '' });
