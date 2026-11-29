import type { Tone } from '../flutics-ui';
import type { IssueArea, IssuePriority, IssueStatus, PlanKey, SprintState } from '../data/model';

export const STATUS: Record<IssueStatus, { label: string; tone: Tone }> = {
  backlog: { label: 'Backlog', tone: 'neutral' },
  todo: { label: 'A fazer', tone: 'info' },
  in_progress: { label: 'Em andamento', tone: 'primary' },
  in_review: { label: 'Em revisão', tone: 'warning' },
  done: { label: 'Concluída', tone: 'success' },
  canceled: { label: 'Cancelada', tone: 'neutral' },
  duplicate: { label: 'Duplicada', tone: 'neutral' },
};

/** Kanban columns, in flow order. canceled/duplicate are terminal and live outside the board. */
export const BOARD_COLUMNS: IssueStatus[] = ['backlog', 'todo', 'in_progress', 'in_review', 'done'];

export const PRIORITY: Record<IssuePriority, { label: string; tone: Tone; rank: number }> = {
  urgent: { label: 'Urgente', tone: 'danger', rank: 0 },
  high: { label: 'Alta', tone: 'warning', rank: 1 },
  medium: { label: 'Média', tone: 'info', rank: 2 },
  low: { label: 'Baixa', tone: 'neutral', rank: 3 },
  none: { label: 'Sem prioridade', tone: 'neutral', rank: 4 },
};

export const AREA: Record<IssueArea, string> = {
  security: 'Segurança',
  scaling: 'Escala',
  ops: 'Operações',
  agents: 'Agentes',
  data: 'Dados',
  integrations: 'Integrações',
  product: 'Produto',
};

export const PLAN: Record<PlanKey, string> = {
  roadmap: 'Roadmap',
  'production-readiness': 'Prontidão para produção',
  scalability: 'Escalabilidade',
  'agent-access': 'Acesso de agentes',
  messaging: 'Mensageria',
  dolibarr: 'Dolibarr',
  transactions: 'Transações',
  'business-logic': 'Regras de negócio',
};

export const SPRINT_STATE: Record<SprintState, { label: string; tone: Tone }> = {
  planned: { label: 'Planejado', tone: 'neutral' },
  active: { label: 'Ativo', tone: 'primary' },
  completed: { label: 'Concluído', tone: 'success' },
};

/** Select options from one of the label maps above. */
export const options = <T extends string>(rec: Record<T, { label: string } | string>) =>
  (Object.keys(rec) as T[]).map((value) => {
    const entry = rec[value] as { label: string } | string;
    return { value, label: typeof entry === 'string' ? entry : entry.label };
  });
