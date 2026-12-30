import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { DatePicker, Input, InputNumber, Select, Switch } from 'antd';
import dayjs from 'dayjs';
import { formatCurrency, formatDate, formatNumber, toast } from '@flutics/sdk';
import { friendlyError, fromMinor } from './format';
import { MoneyInput } from './forms';
import { t } from './i18n';

type Option = { value: string; label: ReactNode };

type Typed =
  | { kind: 'text'; value: string | null; onSave: (v: string | null) => Promise<unknown>; maxLength?: number; required?: boolean; /** Textarea: Enter adds a line, Ctrl/Cmd+Enter or blur saves. */ multiline?: boolean }
  | { kind: 'number'; value: number | null; onSave: (v: number | null) => Promise<unknown>; min?: number; max?: number; integer?: boolean; suffix?: string; required?: boolean }
  /** Value in minor units (centavos). */
  | { kind: 'money'; value: number | null; onSave: (v: number | null) => Promise<unknown>; currency?: string; required?: boolean }
  /** Value as `YYYY-MM-DD`. */
  | { kind: 'date'; value: string | null; onSave: (v: string | null) => Promise<unknown>; required?: boolean }
  | { kind: 'select'; value: string | null; onSave: (v: string | null) => Promise<unknown>; options: Option[]; showSearch?: boolean; allowClear?: boolean }
  | { kind: 'boolean'; value: boolean; onSave: (v: boolean) => Promise<unknown> };

export type InlineFieldProps = Typed & {
  /** Accessible name, e.g. "Preço de Parafuso". */
  label: string;
  /** Plain text for users without write permission or computed fields. */
  readOnly?: boolean;
  /** Custom read view (pills, units); defaults to a formatted value. */
  render?: (value: never) => ReactNode;
  placeholder?: string;
  align?: 'left' | 'right';
};

// Same minimum in both views, so a table column does not reflow when a cell enters edit mode.
const MIN_WIDTH = { text: 100, number: 80, money: 116, date: 116, select: 120, boolean: 0 } as const;

const empty = (v: unknown) => v == null || v === '';

function format(p: Typed): ReactNode {
  const v = p.value;
  if (p.kind === 'boolean') return v ? t('Yes') : t('No');
  if (empty(v)) return null;
  switch (p.kind) {
    case 'money': {
      const cur = p.currency ?? 'BRL';
      return formatCurrency(fromMinor(v as number, cur), cur);
    }
    case 'number':
      return `${formatNumber(v as number, { maximumFractionDigits: 4 })}${p.suffix ? ` ${p.suffix}` : ''}`;
    case 'date':
      return formatDate(v as string, { day: '2-digit', month: '2-digit', year: 'numeric' });
    case 'select':
      return p.options.find((o) => o.value === v)?.label ?? String(v);
    default:
      return String(v);
  }
}

/**
 * Click-to-edit value. Enter or blur saves, Esc cancels. The new value shows at once
 * and rolls back with an error toast if `onSave` rejects. Pass `readOnly` when the user
 * cannot write or the value is computed; the server still enforces permissions.
 */
export function InlineField(props: InlineFieldProps) {
  const { label, readOnly, render, placeholder = '—', align = 'left' } = props;
  const [editing, setEditing] = useState(false);
  // Optimistic value, shown until the parent hands down a fresh `value`.
  const [shown, setShown] = useState<{ v: unknown } | null>(null);
  const [saving, setSaving] = useState(false);
  const draft = useRef<unknown>(props.value);
  const settled = useRef(false);
  const viewRef = useRef<HTMLButtonElement>(null);
  const editorWrapRef = useRef<HTMLSpanElement>(null);
  const width = useRef(0);

  useEffect(() => {
    if (!editing) return;
    const id = window.requestAnimationFrame(() => {
      const el = editorWrapRef.current?.querySelector<HTMLElement>('input,textarea,.ant-select-selection-search-input');
      el?.focus();
    });
    return () => window.cancelAnimationFrame(id);
  }, [editing]);

  useEffect(() => setShown(null), [props.value]);

  const current = shown ? shown.v : props.value;
  const view = { ...props, value: current } as Typed;
  const text = render ? render(current as never) : format(view);
  const multi = props.kind === 'text' && props.multiline;
  const box: CSSProperties = { textAlign: align, minHeight: 24, minWidth: MIN_WIDTH[props.kind], ...(multi && { whiteSpace: 'pre-wrap', display: 'block', width: '100%' }) };

  const latest = useRef(0);
  const start = () => {
    if (saving) return;
    width.current = viewRef.current?.getBoundingClientRect().width ?? 0;
    draft.current = current;
    settled.current = false;
    setEditing(true);
  };
  const close = () => {
    setEditing(false);
    // Keep focus in the row for keyboard users once the editor unmounts.
    // Skip when focus already moved on (blur by click/Tab), or we'd steal it back.
    requestAnimationFrame(() => {
      const a = document.activeElement;
      if (!a || a === document.body) viewRef.current?.focus();
    });
  };
  const commit = (next: unknown) => {
    if (settled.current) return;
    settled.current = true;
    const value = typeof next === 'string' ? next.trim() : next;
    const same = value === current || (empty(value) && empty(current));
    const blocked = 'required' in props && props.required && empty(value);
    if (same || blocked) return close();
    const save = props.onSave as (v: unknown) => Promise<unknown>;
    setShown({ v: empty(value) ? null : value });
    setSaving(true);
    close();
    const id = ++latest.current;
    save(empty(value) ? null : value)
      .catch((err) => {
        if (id !== latest.current) return;
        setShown(null);
        toast(friendlyError(err), 'error');
      })
      .finally(() => id === latest.current && setSaving(false));
  };
  const cancel = () => {
    settled.current = true;
    close();
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      cancel();
    }
  };

  if (props.kind === 'boolean') {
    return <Switch size="small" checked={Boolean(current)} loading={saving} disabled={readOnly} aria-label={label} onClick={(_, e) => e.stopPropagation()} onChange={(v) => { settled.current = false; commit(v); }} />;
  }

  if (readOnly) return <span style={{ ...box, display: 'inline-block', padding: '0 7px' }}>{text ?? placeholder}</span>;

  if (!editing) {
    return (
      <button
        ref={viewRef}
        type="button"
        className="ifx-view"
        aria-label={`${label}: ${typeof text === 'string' ? text : (current ?? t('empty'))}. ${t('Edit')}`}
        data-saving={saving || undefined}
        style={box}
        onClick={(e) => {
          e.stopPropagation();
          start();
        }}
      >
        {text ?? <span className="ifx-empty">{placeholder}</span>}
      </button>
    );
  }

  const common = { size: 'small' as const, 'aria-label': label, style: { width: '100%', minWidth: 0 } };
  let editor: ReactNode;
  switch (props.kind) {
    case 'text':
      editor = props.multiline ? (
        <Input.TextArea {...common} autoSize={{ minRows: 3, maxRows: 12 }} defaultValue={(current as string | null) ?? ''} maxLength={props.maxLength} onChange={(e) => (draft.current = e.target.value)} onKeyDown={(e) => (e.ctrlKey || e.metaKey) && e.key === 'Enter' && commit(draft.current)} onBlur={() => commit(draft.current)} />
      ) : <Input {...common} defaultValue={(current as string | null) ?? ''} maxLength={props.maxLength} onChange={(e) => (draft.current = e.target.value)} onPressEnter={() => commit(draft.current)} onBlur={() => commit(draft.current)} />;
      break;
    case 'number':
      editor = <InputNumber<number> {...common} controls={false} min={props.min ?? 0} max={props.max} precision={props.integer ? 0 : undefined} decimalSeparator="," defaultValue={(current as number | null) ?? undefined} onChange={(v) => (draft.current = v)} onPressEnter={() => commit(draft.current)} onBlur={() => commit(draft.current)} />;
      break;
    case 'money':
      editor = <MoneyInput {...common} controls={false} currency={props.currency} value={(current as number | null) ?? undefined} onChange={(v) => (draft.current = v)} onPressEnter={() => commit(draft.current)} onBlur={() => commit(draft.current)} />;
      break;
    case 'date':
      editor = (
        <DatePicker
          {...common}
          open
          format="DD/MM/YYYY"
          allowClear={!props.required}
          defaultValue={current ? dayjs(current as string) : null}
          onChange={(d) => commit(d ? d.format('YYYY-MM-DD') : null)}
          onOpenChange={(o) => !o && cancel()}
        />
      );
      break;
    case 'select':
      editor = (
        <Select
          {...common}
          defaultOpen
          showSearch={props.showSearch}
          optionFilterProp="label"
          allowClear={props.allowClear}
          options={props.options as never}
          defaultValue={(current as string | null) ?? undefined}
          onChange={(v) => commit(v ?? null)}
          onBlur={cancel}
        />
      );
      break;
  }
  return (
    <span ref={editorWrapRef} onKeyDown={keys} onClick={(e) => e.stopPropagation()} style={{ display: 'inline-block', margin: '0 -7px', ...box, ...(!multi && { width: Math.max(width.current, MIN_WIDTH[props.kind]) }) }}>
      {editor}
    </span>
  );
}
