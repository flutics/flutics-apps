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

// Query ids the UI reads; Composer adds matching flutics.yaml queries later.
function queryRows(id: string, args?: Record<string, unknown>): unknown[] {
  switch (id) {
    case 'conversations_queue':
      return SAMPLE.conversations.filter((c) => c.status !== 'closed');
    case 'conversation_detail':
      return SAMPLE.conversations.filter((c) => c.id === args?.conversation_id);
    case 'participant_detail':
      return SAMPLE.participants.filter((p) => p.id === args?.participant_id);
    case 'messages_list':
      return SAMPLE.messages.filter((m) => m.conversation_id === args?.conversation_id);
    case 'channels_list':
      return SAMPLE.channels;
    case 'canned_replies_list':
      return SAMPLE.canned_replies;
    case 'get_settings':
      return SAMPLE.settings;
    default:
      return [];
  }
}

// Screenshot states: ?state=empty|loading|error. Empty keeps the opened record and settings.
const STATE = new URLSearchParams(window.location.search).get('state');
const KEEP_WHEN_EMPTY = new Set(['conversation_detail', 'participant_detail', 'get_settings']);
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

export const config = { app: 'inbox', app_id: 'inbox', name: 'Inbox', version: '0.1.0', toolchain: '2026.10' };

export function useUser() {
  return { id: '1', name: 'Atendente Lumina', email: 'atendimento@lumina-bronze.example.com' };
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

export const getShellOrigin = () => '';
export const shellHref = (path = '/') => `#${path}`;
export class FluticsError extends Error {
  status = 0;
}
export async function connectMeta() {
  return { url: 'https://broker.example/connect/demo' };
}
export async function listMetaConnections() {
  return { connections: [{ account_id: '17841400000000001', name: '@lumina.bronze' }] };
}
export async function disconnectMeta(_accountId: string) {
  return { ok: true };
}
export async function sendMetaMessage(_accountId: string | number, _recipientId: string | number, _text: string) {
  return { message_id: 'mock-meta-message' };
}
export async function query<T = unknown>(_id: string, _args?: Record<string, unknown>) {
  return { columns: [], rows: [] as T[], row_count: 0, ms: 1 };
}
export async function action(_id?: string, _args?: Record<string, unknown>) {
  return { columns: [], rows: [], row_count: 0, ms: 1 };
}
export const files = { save: async () => {}, open: async () => {} };
export const saveFile = files.save;
export const openFile = files.open;
export function ready() {
  return Promise.resolve();
}
export function getUser() {
  return { id: '1', name: 'Atendente Lumina', email: 'atendimento@lumina-bronze.example.com' };
}
export function useTheme(): 'light' | 'dark' {
  return (document.documentElement.getAttribute('data-theme') as 'light' | 'dark') ?? 'light';
}
export async function recordHref(_app: string, _type: string, id: string | number) {
  return `#/${id}`;
}

// Test/harness locale helpers: keep existing Portuguese assertions under the new i18n layer.
export type Locale = 'en' | 'pt-BR';
export const getLocale = (): Locale => 'pt-BR';
export const useLocale = (): Locale => 'pt-BR';
export const formatDate = (value: string | number | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  value == null || value === '' ? '—' : new Date(value).toLocaleDateString('pt-BR', typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? { ...opts, timeZone: 'UTC' } : opts);
export const formatNumber = (value: number, opts?: Intl.NumberFormatOptions) => new Intl.NumberFormat('pt-BR', opts).format(value);
export const formatCurrency = (value: number, currency: string, opts?: Intl.NumberFormatOptions) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency, ...(opts || {}) }).format(value);
