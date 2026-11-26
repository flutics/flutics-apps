import { useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { SAMPLE } from '../fixtures/sampleData';

const listeners = new Set<() => void>();
const initialPath = window.location.hash.replace(/^#/, '') || '/';
let route = { path: initialPath.startsWith('/') ? initialPath : `/${initialPath}`, search: '' };

export function navigateApp(appPath = '/', search = '', replace = false) {
  route = { path: appPath, search };
  if (!replace) window.history.pushState({}, '', `#${appPath}`);
  listeners.forEach((l) => l());
}

export function useAppRoute() {
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((x) => x + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return route;
}

type Result<T> = { columns: { name: string; type: string }[]; rows: T[]; row_count: number; ms: number };
const table = <T,>(rows: T[]): Result<T> => ({ columns: [], rows, row_count: rows.length, ms: 1 });

const questionsOf = (assignment_id: unknown) => SAMPLE.questions.filter((q) => q.assignment_id === assignment_id);

// Query ids the UI reads; Composer adds matching flutics.yaml queries later.
function queryRows(id: string, args?: Record<string, unknown>): unknown[] {
  switch (id) {
    case 'viewer':
      return SAMPLE.teacher;
    case 't_classes':
      return SAMPLE.classes;
    case 't_review':
      return SAMPLE.submissions.filter((s) => s.status === 'submitted');
    case 't_upcoming':
      return SAMPLE.assignments.filter((a) => a.status === 'published' && a.due_at);
    case 't_class':
      return SAMPLE.classes.filter((c) => c.id === args?.class_id);
    case 't_class_assignments':
      return SAMPLE.assignments.filter((a) => a.class_id === args?.class_id);
    case 't_class_students':
    case 't_roster':
      return SAMPLE.enrollments.filter((e) => e.class_id === args?.class_id);
    case 't_links':
      return SAMPLE.links.filter((l) => SAMPLE.enrollments.some((e) => e.class_id === args?.class_id && e.student_id === l.student_id));
    case 't_grades':
      return SAMPLE.assignments.filter((a) => a.status !== 'draft');
    case 't_assignment':
      return SAMPLE.assignments.filter((a) => a.id === args?.assignment_id);
    case 't_questions':
      return questionsOf(args?.assignment_id);
    case 't_submissions':
      return SAMPLE.submissions.filter((s) => s.assignment_id === args?.assignment_id);
    case 't_submission':
      return SAMPLE.submissions.filter((s) => s.id === args?.submission_id);
    case 't_answers':
      return SAMPLE.answers.filter((a) => a.submission_id === args?.submission_id);
    case 's_assignments':
      return SAMPLE.studentAssignments;
    case 's_instructions':
      return SAMPLE.assignments.filter((a) => a.id === args?.assignment_id);
    case 's_questions':
      return questionsOf(args?.assignment_id);
    case 's_answers': {
      const qids = new Set(questionsOf(args?.assignment_id).map((q) => q.id));
      return SAMPLE.studentAnswers.filter((a) => qids.has(a.question_id));
    }
    default:
      return [];
  }
}

// Screenshot states: ?state=empty|loading|error. Empty keeps opened records so detail pages still render.
const STATE = new URLSearchParams(window.location.search).get('state');
const KEEP_WHEN_EMPTY = new Set(['viewer', 't_class', 't_assignment', 't_questions', 't_submission', 't_answers', 's_instructions', 's_questions', 's_answers']);
const MOCK_ERROR = Object.assign(new Error('Falha de rede ao consultar o servidor.'), { name: 'FluticsError', code: 'network' });

export function useQuery<T = unknown>(id: string, args?: Record<string, unknown>, opts?: { enabled?: boolean }) {
  const enabled = opts?.enabled !== false;
  if (enabled && STATE === 'loading') return { data: null, rows: [] as T[], loading: true, error: null, refetch: async () => null };
  if (enabled && STATE === 'error') return { data: null, rows: [] as T[], loading: false, error: MOCK_ERROR, refetch: async () => null };
  const empty = STATE === 'empty' && !KEEP_WHEN_EMPTY.has(id);
  const rows = (enabled && !empty ? queryRows(id, args) : []) as T[];
  return { data: table(rows), rows, loading: false, error: null, refetch: async () => table(rows) };
}

export function useAction() {
  return { run: async () => table([]), loading: false, error: null };
}

export function toast() {}

export const config = { app: 'homework', app_id: 'homework', name: 'Tarefas', version: '0.1.0', toolchain: '2026.10' };

export function useUser() {
  return SAMPLE.teacher[0];
}

export function Link({ to = '/', children, style, className, onClick }: { to?: string; children: ReactNode; style?: CSSProperties; className?: string; onClick?: (e: MouseEvent) => void }) {
  return (
    <a
      href={`#${to}`}
      style={style}
      className={className}
      onClick={(e) => {
        e.preventDefault();
        navigateApp(to);
        onClick?.(e);
      }}
    >
      {children}
    </a>
  );
}
