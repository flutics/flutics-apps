// Placeholder data shaped like the queries in flutics.yaml. Swap the exports for useQuery calls later.
import dayjs from 'dayjs';
import { day, monthShort, type Config, type Item, type Stage } from './kit/workspace';

export const OWNERS = ['Aline Barros', 'Vitor Nogueira', 'Sabrina Lima'];

export const STAGES: Stage[] = [
  { key: 'triagem', label: 'Triagem', color: '#8B95A5' },
  { key: 'entrevista', label: 'Entrevista', color: '#6C5CE7', wip: 6 },
  { key: 'teste', label: 'Teste prático', color: '#F4B740', wip: 4 },
  { key: 'proposta', label: 'Proposta', color: '#E5879E' },
  { key: 'contratado', label: 'Contratado', color: '#2FBF71' },
];
export const PEOPLE_STAGES: Stage[] = [
  { key: 'experiencia', label: 'Em experiência', color: '#6C5CE7' },
  { key: 'ativo', label: 'Ativo', color: '#2FBF71' },
  { key: 'ferias', label: 'De férias', color: '#22A6C9' },
  { key: 'afastado', label: 'Afastado', color: '#E5879E' },
];
export const DEFAULT_CONFIG: Config = { widgets: {}, density: 'comfortable', stages: STAGES, fields: [{ key: 'f_indicacao', label: 'Indicado por', type: 'text' }] };

const cand = (id: string, name: string, role: string, stage: string, owner: number, src: string, salary: number, due: number, flag?: 'high'): Item => ({
  id, title: `${name} · ${role}`, sub: `Fonte: ${src}`, stage, owner: OWNERS[owner], due: day(due), amount: salary * 100, tags: [src], flag,
  log: [{ at: dayjs().add(-3, 'day').format('DD/MM HH:mm'), text: 'Currículo recebido' }],
});
export const candidates = (): Item[] => [
  cand('k1', 'Bruno Tavares', 'Operador de dobradeira', 'triagem', 0, 'Site', 3200, 3),
  cand('k2', 'Larissa Gomes', 'Analista financeiro', 'triagem', 1, 'LinkedIn', 5200, 4),
  cand('k3', 'Mateus Ribeiro', 'Soldador MIG', 'entrevista', 0, 'Indicação', 3800, 1, 'high'),
  cand('k4', 'Priscila Anjos', 'Analista de marketing', 'entrevista', 2, 'LinkedIn', 4600, 2),
  cand('k5', 'Eduardo Salles', 'Vendedor interno', 'entrevista', 1, 'Site', 3500, 5),
  cand('k6', 'Natália Cruz', 'Conferente de expedição', 'teste', 2, 'Indicação', 2900, 2),
  cand('k7', 'Rodrigo Pontes', 'Soldador MIG', 'proposta', 0, 'Agência', 4000, 1, 'high'),
  cand('k8', 'Helena Duarte', 'Auxiliar administrativo', 'contratado', 1, 'Site', 2600, -4),
];

export interface Person { id: string; name: string; role: string; dept: string; status: string; since: string }
export const DEPTS = [
  { key: 'Produção', total: 24 }, { key: 'Comercial', total: 8 }, { key: 'Financeiro', total: 4 }, { key: 'Marketing', total: 5 }, { key: 'Expedição', total: 7 },
];
const P = (id: string, name: string, role: string, dept: string, status: string, monthsAgo: number): Person => ({ id, name, role, dept, status, since: dayjs().add(-monthsAgo, 'month').format('YYYY-MM-DD') });
export const PEOPLE: Person[] = [
  P('p1', 'Carlos Menezes', 'Gerente de produção', 'Produção', 'ativo', 62), P('p2', 'Patrícia Duarte', 'Supervisora de dobra', 'Produção', 'ativo', 38),
  P('p3', 'Anderson Silva', 'Soldador', 'Produção', 'ferias', 27), P('p4', 'Luciana Prado', 'Operadora de pintura', 'Produção', 'ativo', 15),
  P('p5', 'Marina Costa', 'Coordenadora de marketing', 'Marketing', 'ativo', 29), P('p6', 'Rafael Nunes', 'Analista de mídia', 'Marketing', 'experiencia', 2),
  P('p7', 'Fernanda Alves', 'Líder de expedição', 'Expedição', 'ativo', 44), P('p8', 'Gustavo Reis', 'Conferente', 'Expedição', 'afastado', 19),
  P('p9', 'Júlia Ferraz', 'Executiva de contas', 'Comercial', 'ativo', 11), P('p10', 'Thiago Prado', 'Vendedor interno', 'Comercial', 'experiencia', 1),
  P('p11', 'Bianca Lopes', 'Analista financeira', 'Financeiro', 'ativo', 33), P('p12', 'Diego Ramos', 'Inspetor de qualidade', 'Produção', 'ativo', 24),
];
export const people = (): Item[] => PEOPLE.map((p) => ({
  id: p.id, title: p.name, sub: `${p.role} · ${p.dept}`, stage: p.status, owner: OWNERS[Number(p.id.slice(1)) % 3], tags: [p.dept],
  fields: { Departamento: p.dept, Cargo: p.role, Admissão: dayjs(p.since).format('DD/MM/YYYY') },
  log: [{ at: dayjs(p.since).format('DD/MM/YYYY'), text: 'Admitido' }],
}));

// Absence per department and week. weeksFromNow 0 is the current week.
const LEAVES = [
  { dept: 'Produção', from: 1, weeks: 2, n: 3 }, { dept: 'Produção', from: 3, weeks: 1, n: 2 }, { dept: 'Produção', from: 4, weeks: 3, n: 6 }, { dept: 'Produção', from: 12, weeks: 2, n: 3 }, { dept: 'Produção', from: 18, weeks: 2, n: 4 },
  { dept: 'Comercial', from: 0, weeks: 2, n: 1 }, { dept: 'Comercial', from: 5, weeks: 3, n: 2 }, { dept: 'Comercial', from: 14, weeks: 2, n: 1 },
  { dept: 'Financeiro', from: 4, weeks: 2, n: 1 }, { dept: 'Financeiro', from: 9, weeks: 2, n: 1 },
  { dept: 'Marketing', from: 3, weeks: 3, n: 2 }, { dept: 'Marketing', from: 10, weeks: 1, n: 1 },
  { dept: 'Expedição', from: 0, weeks: 1, n: 1 }, { dept: 'Expedição', from: 4, weeks: 2, n: 3 }, { dept: 'Expedição', from: 16, weeks: 2, n: 2 },
];
export const WEEKS = Array.from({ length: 26 }, (_, i) => dayjs().startOf('week').add(i - 2, 'week'));
export const COVERAGE = DEPTS.map((d) => ({
  dept: d.key, total: d.total,
  cells: WEEKS.map((_, i) => {
    const w = i - 2;
    const out = LEAVES.filter((l) => l.dept === d.key && w >= l.from && w < l.from + l.weeks).reduce((a, l) => a + l.n, 0);
    return { out, pct: Math.round((out / d.total) * 100) };
  }),
}));
export const worst = COVERAGE.flatMap((r) => r.cells.map((c, i) => ({ dept: r.dept, week: WEEKS[i], pct: c.pct, out: c.out, total: r.total }))).filter((c) => c.week.isAfter(dayjs())).sort((a, b) => b.pct - a.pct)[0];

export const MONTHS = Array.from({ length: 12 }, (_, i) => monthShort(dayjs().add(i - 11, 'month')));
export const HEADCOUNT = [41, 41, 42, 43, 43, 44, 44, 45, 46, 46, 47, 48];
export const FUNNEL = [{ label: 'Candidaturas', value: 214 }, { label: 'Entrevistas', value: 58 }, { label: 'Testes práticos', value: 21 }, { label: 'Propostas', value: 9 }, { label: 'Contratações', value: 7 }];
export const TURNOVER = [{ label: 'Produção', value: 11.2 }, { label: 'Expedição', value: 9.8 }, { label: 'Comercial', value: 6.4 }, { label: 'Marketing', value: 4.1 }, { label: 'Financeiro', value: 0 }];
export const TENURE = [{ label: 'Menos de 1 ano', value: 9 }, { label: '1 a 3 anos', value: 17 }, { label: '3 a 5 anos', value: 13 }, { label: 'Mais de 5 anos', value: 9 }];
export const KPIS = {
  headcount: { value: 48, delta: 2.1, spark: HEADCOUNT },
  open: { value: 5, delta: undefined, spark: [3, 4, 4, 6, 5, 5] },
  hire: { value: 27, delta: -10.3, spark: [34, 33, 31, 30, 29, 27] },
  turnover: { value: 8.4, delta: -1.2, spark: [10, 9.6, 9.1, 8.9, 8.6, 8.4] },
};
