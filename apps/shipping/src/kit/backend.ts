// Backend data layer shared by the department apps: board items, stages, custom fields and layout
// all come from the app's queries and actions. Copied into each app; keep copies identical.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { action, toast, useQuery, useUser } from '@flutics/sdk';
import type { Config, CustomField, Item, Stage } from './workspace';

/** Runs an action; failures surface as a toast instead of an unhandled rejection. */
export async function run(id: string, args: Record<string, unknown>, ok?: string): Promise<boolean> {
  try {
    await action(id, args);
    if (ok) toast(ok, 'success');
    return true;
  } catch (e) {
    toast(e instanceof Error && e.message ? e.message : 'Não foi possível concluir a ação.', 'error');
    return false;
  }
}

export interface Person { id: string; name: string }

export interface BoardApi<Row> {
  list: string;
  listArgs?: Record<string, unknown>;
  create: string;
  move: string;
  patch: string;
  /** Query with the item history and the name of its id argument. Omit when the entity has no history. */
  events?: { query: string; idArg: string };
  moveArgs?: (stage: string) => Record<string, unknown>;
  toItem: (row: Row) => Item;
  createArgs: (item: Item, ownerId?: string) => Record<string, unknown>;
  patchArgs: (p: Partial<Item>, ownerId?: string) => Record<string, unknown>;
}

/** What the shared workspace needs from a board, independent of the row type. */
export interface Board {
  api: { events?: { query: string; idArg: string } };
  items: Item[]; people: Person[]; loading: boolean; error: unknown; refetch: () => unknown;
  move: (id: string, stage: string, label: string) => unknown;
  add: (item: Item) => unknown;
  patch: (id: string, p: Partial<Item>) => unknown;
}

export function useBoard<Row>(api: BoardApi<Row>, focusId?: string) {
  // focusId (a deep link) makes the list return that record on the first page even when the board is full.
  const q = useQuery<Row>(api.list, { ...api.listArgs, focus_id: focusId });
  const me = useUser();
  const { refetch } = q;
  const items = useMemo(() => q.rows.map(api.toItem), [q.rows, api]);
  const people = useMemo(() => {
    const m = new Map<string, string>();
    if (me) m.set(me.id, me.name);
    for (const i of items) if (i.ownerId && i.owner) m.set(i.ownerId, i.owner);
    return [...m].map(([id, name]): Person => ({ id, name }));
  }, [items, me]);
  const idOf = useCallback((name?: string) => people.find((p) => p.name === name)?.id, [people]);

  const act = useCallback(async (id: string, args: Record<string, unknown>, ok?: string) => {
    const done = await run(id, args, ok);
    if (done) await refetch();
  }, [refetch]);

  const move = useCallback((id: string, stage: string, label: string) =>
    act(api.move, { id, ...(api.moveArgs ? api.moveArgs(stage) : { stage }) }, `Movido para ${label}`), [act, api]);
  const add = useCallback((item: Item) =>
    act(api.create, api.createArgs(item, idOf(item.owner)), 'Criado'), [act, api, idOf]);
  const patch = useCallback((id: string, p: Partial<Item>) =>
    act(api.patch, { id, ...api.patchArgs(p, idOf(p.owner)) }), [act, api, idOf]);

  return { api, rows: q.rows, items, people, loading: q.loading, error: q.error, refetch, move, add, patch };
}

export interface HistoryRow { id: string; kind: string; text: string | null; at: string; by_name: string | null }

/** Persisted layout, stages and custom fields for one entity. */
export interface StageRow { id: string; key: string; label: string; color: string | null; wip_limit: number | null; position: number; is_done: boolean }
export interface FieldRow { id: string; key: string; label: string; field_type: CustomField['type']; position: number }
export interface LayoutRow { id: string; widgets: Record<string, boolean> | null; density: Config['density'] }

const DEFAULT_LAYOUT = { widgets: {}, density: 'comfortable' } as const;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export const toStage = (r: StageRow): Stage => ({ id: r.id, key: r.key, label: r.label, color: r.color ?? '#8B95A5', wip: r.wip_limit || undefined, done: r.is_done });
export const toField = (r: FieldRow): CustomField => ({ id: r.id, key: r.key, label: r.label, type: r.field_type });

type Write = { id: string; args: Record<string, unknown> };

/** Actions that turn `prev` into `next`: only what changed is written. */
export function diffConfig(prev: Config, next: Config, entity: string, layoutId: string): Write[] {
  const out: Write[] = [];
  if (!same([prev.widgets, prev.density], [next.widgets, next.density])) {
    out.push({ id: 'save_layout', args: { id: layoutId, widgets: next.widgets, density: next.density } });
  }
  next.stages.forEach((s, i) => {
    const old = prev.stages.find((x) => x.id === s.id);
    if (old && prev.stages.indexOf(old) === i && same([old.label, old.color, old.wip], [s.label, s.color, s.wip])) return;
    out.push({ id: 'save_stage', args: { id: s.id, entity, key: s.key, label: s.label, color: s.color, wip_limit: s.wip ?? 0, position: i, is_done: !!s.done } });
  });
  for (const s of prev.stages) if (!next.stages.some((x) => x.id === s.id)) out.push({ id: 'delete_stage', args: { id: s.id } });
  next.fields.forEach((f, i) => {
    const old = prev.fields.find((x) => x.id === f.id);
    if (old && prev.fields.indexOf(old) === i && same([old.label, old.type], [f.label, f.type])) return;
    out.push({ id: 'save_custom_field', args: { id: f.id, entity, key: f.key, label: f.label, field_type: f.type, position: i } });
  });
  for (const f of prev.fields) if (!next.fields.some((x) => x.id === f.id)) out.push({ id: 'delete_custom_field', args: { id: f.id } });
  return out;
}

const SAVE_DELAY_MS = 500;

export function useConfig(entity: string) {
  const stages = useQuery<StageRow>('stages_list', {});
  const fields = useQuery<FieldRow>('custom_fields_list', {});
  const layout = useQuery<LayoutRow>('my_layout', {});
  const remote = useMemo<Config>(() => ({
    widgets: layout.rows[0]?.widgets ?? DEFAULT_LAYOUT.widgets,
    density: layout.rows[0]?.density ?? DEFAULT_LAYOUT.density,
    stages: stages.rows.map(toStage),
    fields: fields.rows.map(toField),
  }), [stages.rows, fields.rows, layout.rows]);

  // Edits show at once and are written after a short pause, so typing a name is one save, not one per key.
  const [draft, setDraft] = useState<Config | null>(null);
  const latest = useRef({ remote, draft, layoutId: layout.rows[0]?.id });
  latest.current = { remote, draft, layoutId: layout.rows[0]?.id };
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const newLayoutId = useRef(crypto.randomUUID());
  const chain = useRef<Promise<void>>(Promise.resolve());
  const refetchAll = useCallback(() => Promise.all([stages.refetch(), fields.refetch(), layout.refetch()]), [stages.refetch, fields.refetch, layout.refetch]);

  // Flushes run one after another, so a second save never diffs against a stale `remote`.
  const flush = useCallback(() => {
    chain.current = chain.current.then(async () => {
      const { remote: prev, draft: next, layoutId } = latest.current;
      if (!next) return;
      const writes = diffConfig(prev, next, entity, layoutId ?? newLayoutId.current);
      const results = await Promise.all(writes.map((w) => run(w.id, w.args)));
      await refetchAll();
      if (results.every(Boolean)) toast('Salvo', 'success');
      setDraft((d) => (d === next ? null : d));
    });
    return chain.current;
  }, [entity, refetchAll]);

  const update = useCallback((next: Config) => {
    setDraft(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  }, [flush]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const reset = useCallback(() => update({ ...latest.current.draft ?? latest.current.remote, widgets: {}, density: DEFAULT_LAYOUT.density }), [update]);

  return {
    config: draft ?? remote, update, reset,
    loading: stages.loading || fields.loading || layout.loading,
    error: stages.error ?? fields.error ?? layout.error,
    refetch: refetchAll,
  };
}

/** Loads the demo dataset (idempotent). Needs the ops-admin group; a denial shows as a toast. */
export async function seedDemo(refetch: () => unknown): Promise<void> {
  if (await run('seed_demo', {}, 'Dados de demonstração carregados')) await refetch();
}
