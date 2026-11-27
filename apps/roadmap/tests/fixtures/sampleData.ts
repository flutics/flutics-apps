/** Flutics plataforma — fictional Roadmap demo data. Screenshots freeze the clock at NOW. */
import type {
  ActivityRow,
  BoardRow,
  BurndownPoint,
  CommentRow,
  IssueArea,
  IssuePriority,
  IssueRow,
  IssueStatus,
  PersonRow,
  PlanKey,
  SettingRow,
  SprintRow,
} from '../../src/data/model';

export const NOW = '2026-11-26T15:00:00-03:00';
export const BOARD_ID = 'b-1';
export const ISSUE_KEY = 'FLU-130';
export const SPRINT_ID = 'sp-1';

const people: PersonRow[] = [
  { id: 'u-rafael', name: 'Rafael Antunes', email: 'rafael@flutics.example.com' },
  { id: 'u-sofia', name: 'Sofia Marques', email: 'sofia@flutics.example.com' },
  { id: 'u-tiago', name: 'Tiago Barros', email: 'tiago@flutics.example.com' },
  { id: 'u-nina', name: 'Nina Costa', email: 'nina@flutics.example.com' },
  { id: 'u-caio', name: 'Caio Ferreira', email: 'caio@flutics.example.com' },
];
const personName = (id: string | null) => people.find((p) => p.id === id)?.name ?? null;

const boards: BoardRow[] = [{ id: 'b-1', name: 'Plataforma', key_prefix: 'FLU', description: 'Trabalho de plataforma e infraestrutura dos apps Flutics.', next_key: 141, issue_count: 18 }];

type Seed = {
  n: number;
  title: string;
  status: IssueStatus;
  priority: IssuePriority;
  area: IssueArea;
  plan?: PlanKey;
  sprint?: string;
  owner?: string;
  estimate?: number;
  labels?: string[];
  parent?: string;
  duplicate_of?: string;
  description?: string;
};

const seeds: Seed[] = [
  { n: 130, title: 'Rotacionar segredos do webhook da Meta', status: 'in_progress', priority: 'urgent', area: 'security', plan: 'production-readiness', sprint: 'sp-1', owner: 'u-sofia', estimate: 3, labels: ['segredos', 'meta'], description: 'Mover os tokens do webhook da Meta para o cofre e rotacioná-los sem downtime. Atualizar o publish para ler o nome do segredo, nunca o valor.' },
  { n: 120, title: 'Isolar tenant no publish --workspace', status: 'in_progress', priority: 'urgent', area: 'security', plan: 'production-readiness', sprint: 'sp-1', owner: 'u-rafael', estimate: 2, labels: ['multi-tenant'] },
  { n: 128, title: 'Rate limit por workspace nas publicações', status: 'in_review', priority: 'high', area: 'scaling', plan: 'scalability', sprint: 'sp-1', owner: 'u-tiago', estimate: 5, labels: ['rate-limit'] },
  { n: 129, title: 'Burndown do sprint na home', status: 'in_review', priority: 'low', area: 'product', plan: 'roadmap', sprint: 'sp-1', owner: 'u-nina', estimate: 2 },
  { n: 131, title: 'Fila de retry para entregas do WhatsApp', status: 'todo', priority: 'medium', area: 'integrations', plan: 'messaging', sprint: 'sp-1', owner: 'u-caio', estimate: 3, labels: ['whatsapp'] },
  { n: 132, title: 'Permissões de agente por app', status: 'todo', priority: 'high', area: 'agents', plan: 'agent-access', sprint: 'sp-1', owner: 'u-rafael', estimate: 5 },
  { n: 134, title: 'Publish falha ao importar sales.contacts_v1 sem app publicado', status: 'todo', priority: 'high', area: 'integrations', plan: 'business-logic', sprint: 'sp-1', owner: 'u-caio', estimate: 2, labels: ['ci', 'imports'] },
  { n: 126, title: 'Migração Postgres 16 — índices do inbox', status: 'done', priority: 'high', area: 'data', plan: 'production-readiness', sprint: 'sp-1', owner: 'u-nina', estimate: 3 },
  { n: 127, title: 'Alertas de SLA no inbox', status: 'done', priority: 'medium', area: 'product', plan: 'roadmap', sprint: 'sp-1', owner: 'u-tiago', estimate: 3 },
  { n: 121, title: 'Schema inicial do inbox', status: 'done', priority: 'high', area: 'data', plan: 'production-readiness', sprint: 'sp-0', owner: 'u-nina', estimate: 5 },
  { n: 122, title: 'CI de validação dos apps', status: 'done', priority: 'medium', area: 'ops', plan: 'production-readiness', sprint: 'sp-0', owner: 'u-caio', estimate: 3 },
  { n: 139, title: 'Escopos de leitura por app para agentes', status: 'backlog', priority: 'medium', area: 'agents', plan: 'agent-access', owner: 'u-sofia', estimate: 2, parent: 'i-132' },
  { n: 140, title: 'Auditoria de ações de agente', status: 'backlog', priority: 'low', area: 'agents', plan: 'agent-access', estimate: 2, parent: 'i-132' },
  { n: 136, title: 'Transações idempotentes no billing', status: 'backlog', priority: 'high', area: 'data', plan: 'transactions', estimate: 5, labels: ['billing'] },
  { n: 135, title: 'Suporte a Dolibarr para faturas', status: 'backlog', priority: 'low', area: 'integrations', plan: 'dolibarr' },
  { n: 138, title: 'Escalar workers de publish', status: 'backlog', priority: 'medium', area: 'scaling', plan: 'scalability', estimate: 3 },
  { n: 137, title: 'Documentar limites de rate', status: 'canceled', priority: 'low', area: 'ops', plan: 'production-readiness' },
  { n: 125, title: 'Rotação de segredos (duplicada)', status: 'duplicate', priority: 'none', area: 'security', duplicate_of: 'i-130' },
];

const issues: IssueRow[] = seeds.map((s, i) => ({
  id: `i-${s.n}`,
  board_id: 'b-1',
  issue_key: `FLU-${s.n}`,
  key_num: s.n,
  code: null,
  title: s.title,
  description: s.description ?? null,
  status: s.status,
  position: i,
  priority: s.priority,
  estimate: s.estimate ?? null,
  labels: s.labels ?? [],
  area: s.area,
  plan: s.plan ?? null,
  plan_section: null,
  sprint_id: s.sprint ?? null,
  parent_id: s.parent ?? null,
  duplicate_of: s.duplicate_of ?? null,
  owner_id: s.owner ?? null,
  owner_name: personName(s.owner ?? null),
  sprint_name: s.sprint === 'sp-1' ? 'Ciclo 24' : s.sprint === 'sp-0' ? 'Ciclo 23' : null,
  comment_count: s.n === 130 ? 3 : s.n === 128 ? 1 : 0,
  child_count: s.n === 132 ? 2 : 0,
}));

const sprints: SprintRow[] = [
  { id: 'sp-1', board_id: 'b-1', name: 'Ciclo 24', goal: 'Fechar os itens de prontidão para produção e segurança.', start_date: '2026-11-16', end_date: '2026-11-27', state: 'active', capacity: 24, issue_count: 9, done_count: 2, points_total: 28, points_done: 6 },
  { id: 'sp-2', board_id: 'b-1', name: 'Ciclo 25', goal: 'Escalabilidade de publish e acesso de agentes.', start_date: '2026-11-30', end_date: '2026-12-11', state: 'planned', capacity: 24, issue_count: 0, done_count: 0, points_total: 0, points_done: 0 },
  { id: 'sp-0', board_id: 'b-1', name: 'Ciclo 23', goal: 'Schema do inbox e CI dos apps.', start_date: '2026-11-02', end_date: '2026-11-13', state: 'completed', capacity: 22, issue_count: 2, done_count: 2, points_total: 8, points_done: 8 },
];

// Active-sprint burndown: remaining points per day vs. the ideal line.
const burndown: BurndownPoint[] = [
  { date: '2026-11-16', remaining: 28, ideal: 28 },
  { date: '2026-11-17', remaining: 28, ideal: 24.9 },
  { date: '2026-11-18', remaining: 25, ideal: 21.8 },
  { date: '2026-11-19', remaining: 25, ideal: 18.7 },
  { date: '2026-11-20', remaining: 25, ideal: 15.6 },
  { date: '2026-11-23', remaining: 22, ideal: 12.4 },
  { date: '2026-11-24', remaining: 22, ideal: 9.3 },
  { date: '2026-11-25', remaining: 22, ideal: 6.2 },
  { date: '2026-11-26', remaining: 22, ideal: 3.1 },
];

const comments: CommentRow[] = [
  { id: 'c-1', issue_id: 'i-130', body: 'Consegui ler o segredo do cofre pelo nome. Falta cobrir a rotação sem derrubar o webhook ativo.', author_name: 'Sofia Marques', created_at: '2026-11-25T11:20:00-03:00' },
  { id: 'c-2', issue_id: 'i-130', body: 'Podemos manter os dois segredos válidos por 24 h durante a troca. Alinho com ops a janela.', author_name: 'Rafael Antunes', created_at: '2026-11-25T16:05:00-03:00' },
  { id: 'c-3', issue_id: 'i-130', body: 'Fechado. Deixo o publish lendo só o nome do segredo e documento no runbook.', author_name: 'Sofia Marques', created_at: '2026-11-26T09:40:00-03:00' },
  { id: 'c-4', issue_id: 'i-128', body: 'Limite inicial de 30 publicações por minuto por workspace; acima disso o CLI recebe 429 com Retry-After.', author_name: 'Tiago Barros', created_at: '2026-11-26T10:15:00-03:00' },
];

const activity: ActivityRow[] = [
  { id: 'a-1', issue_id: 'i-130', kind: 'status_change', from_status: 'todo', to_status: 'in_progress', detail: null, field_name: null, old_value: null, new_value: null, actor_name: 'Sofia Marques', created_at: '2026-11-24T10:05:00-03:00' },
  { id: 'a-2', issue_id: 'i-130', kind: 'field_change', from_status: null, to_status: null, detail: null, field_name: 'priority', old_value: 'high', new_value: 'urgent', actor_name: 'Rafael Antunes', created_at: '2026-11-24T10:40:00-03:00' },
  { id: 'a-3', issue_id: 'i-130', kind: 'field_change', from_status: null, to_status: null, detail: null, field_name: 'sprint', old_value: null, new_value: 'Ciclo 24', actor_name: 'Rafael Antunes', created_at: '2026-11-24T10:41:00-03:00' },
];

const settings: SettingRow[] = [
  { name: 'default_board', value: 'Plataforma' },
  { name: 'triage_owner', value: 'Rafael Antunes' },
];

export const SAMPLE = { boards, people, issues, sprints, burndown, comments, activity, settings };
