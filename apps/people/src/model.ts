// Row shapes returned by the queries in flutics.yaml, plus the mappings that turn them into board items and charts.
import dayjs from 'dayjs';
import type { BoardApi } from './kit/backend';
import type { Stage } from './kit/workspace';

// bigint columns can arrive as strings.
const n = (v: unknown) => Number(v ?? 0);

export const SOURCE_LABEL: Record<string, string> = { site: 'Site', linkedin: 'LinkedIn', referral: 'Indicação', agency: 'Agência', other: 'Outra' };

export interface CandidateRow {
  id: string; title: string; subtitle: string | null; stage: string; owner: string | null; owner_name: string | null; due_date: string | null;
  amount_minor: number | string; flag: 'high' | 'normal' | 'low'; tags: string[] | null; custom: Record<string, string> | null; job_title: string | null; source: string;
}

export const candidateApi: BoardApi<CandidateRow> = {
  list: 'candidates_list',
  listArgs: { limit: 500 },
  create: 'create_candidate',
  move: 'move_candidate',
  patch: 'update_candidate',
  events: { query: 'candidates_events_list', idArg: 'candidate_id' },
  toItem: (r) => ({
    id: r.id, title: r.title, sub: r.subtitle ?? undefined, stage: r.stage, owner: r.owner_name ?? undefined, ownerId: r.owner ?? undefined, due: r.due_date ?? undefined,
    amount: n(r.amount_minor) || undefined, flag: r.flag === 'normal' ? undefined : r.flag, tags: r.tags ?? undefined, custom: r.custom ?? undefined,
    fields: { Vaga: r.job_title ?? '—', Origem: SOURCE_LABEL[r.source] ?? r.source },
  }),
  createArgs: (i, owner) => ({ title: i.title, stage: i.stage, owner, due_date: i.due, amount_minor: i.amount, client_ref: crypto.randomUUID() }),
  patchArgs: (p, owner) => ({ ...(p.owner !== undefined && { owner }), due_date: p.due, custom: p.custom }),
};

// People move between situations, which are the `people.status` enum, so the board's columns are fixed.
export const PEOPLE_STAGES: Stage[] = [
  { key: 'probation', label: 'Em experiência', color: '#6C5CE7' },
  { key: 'active', label: 'Ativo', color: '#2FBF71' },
  { key: 'vacation', label: 'De férias', color: '#22A6C9' },
  { key: 'leave', label: 'Afastado', color: '#E5879E' },
  { key: 'offboarded', label: 'Desligado', color: '#8B95A5', done: true },
];

export interface PersonRow { id: string; full_name: string; role: string | null; department: string | null; status: string; hired_on: string | null; custom: Record<string, string> | null }

export const personApi: BoardApi<PersonRow> = {
  list: 'people_list',
  listArgs: { limit: 500 },
  create: 'create_person',
  move: 'update_person',
  patch: 'update_person',
  moveArgs: (status) => ({ status }),
  toItem: (r) => ({
    id: r.id, title: r.full_name, sub: [r.role, r.department].filter(Boolean).join(' · ') || undefined, stage: r.status, tags: r.department ? [r.department] : undefined,
    fields: { Departamento: r.department ?? '—', Cargo: r.role ?? '—', Admissão: r.hired_on ? dayjs(r.hired_on).format('DD/MM/YYYY') : '—' },
    custom: r.custom ?? undefined,
  }),
  createArgs: (i) => ({ full_name: i.title, status: i.stage, hired_on: dayjs().format('YYYY-MM-DD') }),
  patchArgs: () => ({}),
};

export interface CoverageRow { department: string; week: string; absent: number | string; headcount: number | string }
export interface Coverage { dept: string; total: number; cells: { out: number; pct: number }[] }

/** First Sunday shown is two weeks back; 26 weeks in all. */
export const weeksFrom = (today = dayjs()) => Array.from({ length: 26 }, (_, i) => today.startOf('week').add(i - 2, 'week'));

/** One row per department with people on staff; `rows` give who is out in each week (the query's weeks start on Monday). */
export function toCoverage(people: PersonRow[], rows: CoverageRow[], weeks = weeksFrom()): Coverage[] {
  const total = new Map<string, number>();
  for (const p of people) if (p.status !== 'offboarded' && p.department) total.set(p.department, (total.get(p.department) ?? 0) + 1);
  const first = weeks[0].startOf('day');
  return [...total].map(([dept, t]) => {
    const out = weeks.map(() => 0);
    for (const r of rows) {
      if (r.department !== dept) continue;
      const i = Math.floor(dayjs(r.week).diff(first, 'day') / 7);
      if (i >= 0 && i < out.length) out[i] = Math.max(out[i], n(r.absent));
    }
    return { dept, total: t, cells: out.map((o) => ({ out: o, pct: Math.round((o / t) * 100) })) };
  });
}

export const worstWeek = (cov: Coverage[], weeks = weeksFrom(), today = dayjs()) =>
  cov.flatMap((r) => r.cells.map((c, i) => ({ dept: r.dept, week: weeks[i], pct: c.pct, out: c.out, total: r.total })))
    .filter((c) => c.week.isAfter(today) && c.out > 0).sort((a, b) => b.pct - a.pct)[0];

const staff = (people: PersonRow[]) => people.filter((p) => p.status !== 'offboarded');

/** Staff on the payroll at the end of each of the last 12 months, from admission dates. */
export function headcountByMonth(people: PersonRow[], today = dayjs()) {
  const months = Array.from({ length: 12 }, (_, i) => today.add(i - 11, 'month').endOf('month'));
  return { months, values: months.map((m) => staff(people).filter((p) => p.hired_on && !dayjs(p.hired_on).isAfter(m)).length) };
}

export const TENURE_BUCKETS = ['Menos de 1 ano', '1 a 3 anos', '3 a 5 anos', 'Mais de 5 anos'];
export function tenure(people: PersonRow[], today = dayjs()) {
  const v = [0, 0, 0, 0];
  for (const p of staff(people)) {
    if (!p.hired_on) continue;
    const y = today.diff(dayjs(p.hired_on), 'year', true);
    v[y < 1 ? 0 : y < 3 ? 1 : y < 5 ? 2 : 3]++;
  }
  return TENURE_BUCKETS.map((label, i) => ({ label, value: v[i] }));
}

/** Share of everyone ever hired in a department who has left. */
export function exitsByDept(people: PersonRow[]) {
  const m = new Map<string, { all: number; out: number }>();
  for (const p of people) {
    if (!p.department) continue;
    const e = m.get(p.department) ?? { all: 0, out: 0 };
    e.all++; if (p.status === 'offboarded') e.out++;
    m.set(p.department, e);
  }
  return [...m].map(([label, e]) => ({ label, value: Math.round((e.out / e.all) * 1000) / 10 })).sort((a, b) => b.value - a.value);
}

export interface StageSummaryRow { stage: string; n: number | string }
/** Candidates currently in each stage or beyond, in stage order. */
export const funnel = (stages: Stage[], rows: StageSummaryRow[]) => {
  const count = (k: string) => n(rows.find((r) => r.stage === k)?.n);
  return stages.map((s, i) => ({ label: s.label, value: stages.slice(i).reduce((a, x) => a + count(x.key), 0) }));
};
