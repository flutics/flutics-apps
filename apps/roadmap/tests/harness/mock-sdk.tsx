import { useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { message } from 'antd';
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

// Fixture answers for the query ids declared in flutics.yaml.
function queryRows(id: string, args?: Record<string, unknown>): unknown[] {
  switch (id) {
    case 'list_boards':
      return SAMPLE.boards;
    case 'list_issues':
      return SAMPLE.issues;
    case 'list_sprints':
      return SAMPLE.sprints;
    case 'active_sprint':
      return SAMPLE.sprints.filter((s) => s.state === 'active');
    case 'sprint_burndown':
      // Only the active sprint has burndown history in the fixtures.
      return args?.sprint_id === 'sp-1' ? SAMPLE.burndown : [];
    case 'issue_detail':
      return SAMPLE.issues.filter((i) => i.issue_key === args?.issue_key);
    case 'issue_children':
      return SAMPLE.issues.filter((i) => i.parent_id === args?.parent_id);
    case 'issue_comments':
      return SAMPLE.issues.filter((i) => i.issue_key === args?.issue_key).flatMap((i) => SAMPLE.comments.filter((c) => c.issue_id === i.id));
    case 'issue_activity':
      return SAMPLE.issues.filter((i) => i.issue_key === args?.issue_key).flatMap((i) => SAMPLE.activity.filter((a) => a.issue_id === i.id));
    case 'list_people':
      return SAMPLE.people;
    case 'get_settings':
      return SAMPLE.settings;
    default:
      return [];
  }
}

// Screenshot states: ?state=empty|loading|error. Empty keeps opened records so detail pages still render.
const STATE = new URLSearchParams(window.location.search).get('state');
const KEEP_WHEN_EMPTY = new Set(['list_boards', 'issue_detail', 'issue_children', 'issue_comments', 'issue_activity', 'list_people', 'get_settings']);
const MOCK_ERROR = Object.assign(new Error('Falha de rede ao consultar o servidor.'), { name: 'FluticsError', code: 'network' });

export function useQuery<T = unknown>(id: string, args?: Record<string, unknown>, opts?: { enabled?: boolean }) {
  const enabled = opts?.enabled !== false;
  if (enabled && STATE === 'loading') return { data: null, rows: [] as T[], loading: true, error: null, refetch: async () => null };
  if (enabled && STATE === 'error') return { data: null, rows: [] as T[], loading: false, error: MOCK_ERROR, refetch: async () => null };
  const empty = STATE === 'empty' && !KEEP_WHEN_EMPTY.has(id);
  const rows = (enabled && !empty ? queryRows(id, args) : []) as T[];
  return { data: table(rows), rows, loading: false, error: null, refetch: async () => table(rows) };
}

export async function query<T = unknown>(id: string, args?: Record<string, unknown>) {
  return table(queryRows(id, args) as T[]);
}

// Writes are not simulated: the screenshots only read.
export async function action() {
  return table([]);
}

export function toast(text: string) {
  void message.info(text);
}

export const getShellOrigin = () => '';
export const shellHref = (path = '/') => `#${path}`;

export const config = { app: 'roadmap', app_id: 'roadmap', name: 'Roadmap', version: '0.1.0', toolchain: '2026.10' };

export function useUser() {
  return SAMPLE.people[0];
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
