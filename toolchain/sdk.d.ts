// Types for the toolchain SDK; the runtime comes from the import map.
declare module '@flutics/sdk' {
  export type Theme = 'light' | 'dark';
  export type User = { id: string; name: string; email: string };
  export type Result<T> = {
    columns: { name: string; type: string }[];
    rows: T[];
    row_count: number;
    truncated?: boolean;
    reason?: 'rows' | 'bytes';
    ms: number;
  };
  export class FluticsError extends Error {
    status: number;
    detail?: unknown;
    constructor(message?: string, status?: number, detail?: unknown);
  }
  export function query<T = any>(id: string, args?: Record<string, unknown>): Promise<Result<T>>;
  export function action<T = any>(id: string, args?: Record<string, unknown>): Promise<Result<T>>;
  export function toast(text: string, kind?: 'success' | 'error'): void;
  export function ready(): Promise<void>;
  export function getUser(): User | null;
  export function getTheme(): Theme;
  export type Locale = 'en' | 'pt-BR';
  export function getLocale(): Locale;
  export function useLocale(): Locale;
  export function formatDate(value: string | number | Date | null | undefined, opts?: Intl.DateTimeFormatOptions, locale?: Locale): string;
  export function formatNumber(value: number, opts?: Intl.NumberFormatOptions, locale?: Locale): string;
  export function formatCurrency(value: number, currency: string, opts?: Intl.NumberFormatOptions, locale?: Locale): string;
  export function getShellOrigin(): string;
  export function useTheme(): Theme;
  export function useUser(): User | null;
  export function useQuery<T = any>(
    id: string,
    args?: Record<string, unknown>,
    opts?: { enabled?: boolean },
  ): {
    data: Result<T> | null;
    rows: T[];
    loading: boolean;
    error: FluticsError | null;
    refetch: () => Promise<Result<T> | null>;
  };
  export function useAction<T = any>(id: string): {
    run: (args?: Record<string, unknown>) => Promise<Result<T>>;
    loading: boolean;
    error: FluticsError | null;
  };
  export const config: { app: string; app_id: string; name: string; version: string; toolchain: string };
  export function useAppRoute(): { path: string; search: string };
  export function navigateApp(appPath?: string, search?: string, replace?: boolean): void;
  export function shellHref(appPath?: string, search?: string): string;
  export function recordHref(app: string, type: string, id: string | number): Promise<string>;
  export function openRecord(app: string, type: string, id: string | number): Promise<void>;
  export type MetaConnection = { account_id: string; name: string };
  export function connectMeta(): Promise<{ url: string }>;
  export function listMetaConnections(): Promise<{ connections: MetaConnection[] }>;
  export function disconnectMeta(accountId: string | number): Promise<{ ok: true }>;
  export function sendMetaMessage(accountId: string | number, recipientId: string | number, text: string): Promise<{ message_id: string }>;
  export function Link(props: {
    to?: string;
    search?: string;
    replace?: boolean;
    children: React.ReactNode;
    className?: string;
    style?: React.CSSProperties;
    onClick?: (event: React.MouseEvent) => void;
  }): JSX.Element;
  export type FilePayload = Uint8Array | ArrayBuffer | Blob | string;
  export type FileOptions = {
    filename: string;
    contentType?: string;
  };
  export const files: {
    save(data: FilePayload, options: FileOptions): Promise<void>;
    open(data: FilePayload, options: FileOptions): Promise<void>;
  };
  /** Renders a document declared for the app (core PDF documents) and saves it; `record` is passed to its query as `id`. */
  export function DownloadPdf(props: { document: string; record?: string; args?: Record<string, unknown>; children?: React.ReactNode } & Record<string, unknown>): JSX.Element;
  export function saveFile(data: FilePayload, options: FileOptions): Promise<void>;
  export function openFile(data: FilePayload, options: FileOptions): Promise<void>;
  export type EventSubscriptionRow = {
    id: string;
    app: string;
    event_type: string;
    action: string;
    enabled: boolean;
    active: boolean;
    done: number;
    pending: number;
    retrying: number;
    dead: number;
    parked: number;
    oldest_pending_seconds: number;
    last_run_at: string | null;
    last_status: string;
  };
  export type EventDeliveryRow = {
    id: string;
    event_id: string;
    event_type: string;
    subject: string;
    correlation_id: string;
    subscription_id: string;
    app: string;
    action: string;
    status: string;
    attempts: number;
    deduplicated: boolean;
    last_error: string | null;
    next_attempt_at: string;
    created_at: string;
    updated_at: string;
  };
  export type PublishedEventRow = {
    type: string;
    subject: string;
    correlation_id: string;
    created_at: string;
  };
  export type AppEventsOwnResponse = { subscriptions: EventSubscriptionRow[] };
  export type AppEventsDeliveriesResponse = {
    deliveries: EventDeliveryRow[];
    published: PublishedEventRow[];
  };
  export const events: {
    own(): Promise<AppEventsOwnResponse>;
    deliveries(opts?: { status?: string; limit?: number }): Promise<AppEventsDeliveriesResponse>;
  };
  export const queue: {
    send(actionId: string, args?: Record<string, unknown>, opts?: { dedupeKey?: string }): Promise<void>;
  };
}