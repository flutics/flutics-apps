/**
 * Row shapes for the Roadmap (Linear-style issue tracker) v1 data model. Field names and enums
 * mirror the flutics.yaml tables Composer will add when the backend is wired; `*_name` and `*_count`
 * are display columns joined by the queries. UI reads these via @flutics/sdk; nothing touches the network.
 */

export type IssueStatus = 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done' | 'canceled' | 'duplicate';
export type IssuePriority = 'urgent' | 'high' | 'medium' | 'low' | 'none';
export type IssueArea = 'security' | 'scaling' | 'ops' | 'agents' | 'data' | 'integrations' | 'product';
export type PlanKey = 'roadmap' | 'production-readiness' | 'scalability' | 'agent-access' | 'messaging' | 'dolibarr' | 'transactions' | 'business-logic';
export type SprintState = 'planned' | 'active' | 'completed';
export type ActivityKind = 'status_change' | 'field_change' | 'comment';

/** Allowed status transitions (issues.status state machine). */
export const STATUS_TRANSITIONS: Record<IssueStatus, IssueStatus[]> = {
  backlog: ['todo', 'canceled', 'duplicate'],
  todo: ['backlog', 'in_progress', 'canceled', 'duplicate'],
  in_progress: ['in_review', 'todo', 'canceled', 'duplicate'],
  in_review: ['done', 'in_progress', 'canceled', 'duplicate'],
  done: ['todo', 'canceled', 'duplicate'],
  canceled: ['todo'],
  duplicate: ['todo'],
};

export type BoardRow = {
  id: string;
  name: string;
  key_prefix: string;
  description: string | null;
  next_key: number;
  /** Joined. */
  issue_count: number;
};

export type IssueRow = {
  id: string;
  board_id: string;
  issue_key: string;
  key_num: number;
  code: string | null;
  title: string;
  description: string | null;
  status: IssueStatus;
  position: number;
  priority: IssuePriority;
  estimate: number | null;
  labels: string[];
  area: IssueArea;
  plan: PlanKey | null;
  plan_section: string | null;
  sprint_id: string | null;
  parent_id: string | null;
  duplicate_of: string | null;
  owner_id: string | null;
  /** Joined display columns. */
  owner_name: string | null;
  sprint_name: string | null;
  comment_count: number;
  child_count: number;
};

export type SprintRow = {
  id: string;
  board_id: string;
  name: string;
  goal: string | null;
  start_date: string | null;
  end_date: string | null;
  state: SprintState;
  capacity: number | null;
  /** Joined roll-ups. */
  issue_count: number;
  done_count: number;
  points_total: number;
  points_done: number;
};

export type CommentRow = {
  id: string;
  issue_id: string;
  body: string;
  /** Joined. */
  author_name: string;
  created_at: string;
};

export type ActivityRow = {
  id: string;
  issue_id: string;
  kind: ActivityKind;
  from_status: IssueStatus | null;
  to_status: IssueStatus | null;
  detail: string | null;
  field_name: string | null;
  old_value: string | null;
  new_value: string | null;
  /** Joined. */
  actor_name: string;
  created_at: string;
};

export type PersonRow = {
  id: string;
  name: string;
  email: string | null;
};

export type SettingRow = {
  name: string;
  value: string;
};

/** Burndown point for the active sprint chart. */
export type BurndownPoint = {
  date: string;
  remaining: number;
  ideal: number;
};
