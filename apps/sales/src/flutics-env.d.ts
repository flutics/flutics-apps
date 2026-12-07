declare module '@flutics/sdk' {
  export type Theme = 'light' | 'dark';
  export type User = { id: string; name: string; email: string };
  export type Result<T> = { columns: { name: string; type: string }[]; rows: T[]; row_count: number; truncated?: boolean; reason?: 'rows' | 'bytes'; ms: number };
  export class FluticsError extends Error { status: number; detail?: unknown }
  export function query<T = any>(id: string, args?: Record<string, unknown>): Promise<Result<T>>;
  export function action<T = any>(id: string, args?: Record<string, unknown>): Promise<Result<T>>;
  export function toast(text: string, kind?: 'success' | 'error'): void;
  export function ready(): Promise<void>;
  export function getUser(): User | null;
  export function getTheme(): Theme;
  export function useTheme(): Theme;
  export function useUser(): User | null;
  export function useQuery<T = any>(id: string, args?: Record<string, unknown>, opts?: { enabled?: boolean }): {
    data: Result<T> | null; rows: T[]; loading: boolean; error: FluticsError | null; refetch: () => Promise<Result<T> | null>;
  };
  export function useAction<T = any>(id: string): {
    run: (args?: Record<string, unknown>) => Promise<Result<T>>; loading: boolean; error: FluticsError | null;
  };
  export function Metric(props: {
    metric: string; by?: string | string[]; time?: { from: string; to: string; grain: 'day' | 'week' | 'month' };
    where?: Record<string, string>; limit?: number; label?: string; height?: number;
  }): JSX.Element;
  export const config: { app: string; app_id: string; name: string; version: string; toolchain: string };
}
