import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, Drawer, Form, InputNumber, type FormInstance, type InputNumberProps } from 'antd';
import { action, getShellOrigin, query, recordHref, shellHref, config, toast } from '@flutics/sdk';
import { useBreakpoint } from './hooks/useBreakpoint';
import { formatMoneyInput, friendlyError, fromMinor, parseMoneyInput, toMinor } from './format';
import { t } from './i18n';

/** Fired after any successful action so every mounted query can reload. */
export const CHANGED_EVENT = 'flutics:changed';

export function useRefetchOnChange(...queries: { refetch: () => unknown }[]) {
  const ref = useRef(queries);
  ref.current = queries;
  useEffect(() => {
    const reload = () => ref.current.forEach((q) => void q.refetch());
    window.addEventListener(CHANGED_EVENT, reload);
    return () => window.removeEventListener(CHANGED_EVENT, reload);
  }, []);
}

export const notifyChanged = () => window.dispatchEvent(new Event(CHANGED_EVENT));

/**
 * Runs actions with error toasts, one busy key and an app-wide reload.
 * Resolves to true on success; a call made while another is running is ignored.
 */
export function useRun() {
  const [busy, setBusy] = useState<string | null>(null);
  const locked = useRef(false);
  const runTask = useCallback(async (key: string, task: () => Promise<unknown>, success?: string) => {
    if (locked.current) return false;
    locked.current = true;
    setBusy(key);
    try {
      await task();
      if (success) toast(success);
      return true;
    } catch (err) {
      toast(friendlyError(err), 'error');
      return false;
    } finally {
      locked.current = false;
      setBusy(null);
      // Also after a failure: a multi-step task may have written before failing.
      notifyChanged();
    }
  }, []);
  const run = useCallback(
    (id: string, args: Record<string, unknown>, success?: string, key = id) => runTask(key, () => action(id, args), success),
    [runTask],
  );
  return { run, runTask, busy };
}

/**
 * Create/edit drawer. `onSubmit` receives the form values and a record id that stays
 * the same until the drawer closes, so a retried save never duplicates the record.
 */
export function FormDrawer<V extends object>({
  open,
  title,
  submitLabel,
  onClose,
  onSubmit,
  initialValues,
  recordId,
  form: external,
  width = 480,
  children,
}: {
  open: boolean;
  title: ReactNode;
  submitLabel: string;
  onClose: () => void;
  onSubmit: (values: V, id: string) => Promise<unknown>;
  initialValues?: Partial<V>;
  /** Existing record id when editing. */
  recordId?: string;
  form?: FormInstance<V>;
  width?: number;
  children: ReactNode;
}) {
  const mobile = useBreakpoint(767);
  const [own] = Form.useForm<V>();
  const form = external ?? own;
  const [saving, setSaving] = useState(false);
  const id = useRef('');

  useEffect(() => {
    if (!open) return;
    id.current = recordId ?? crypto.randomUUID();
    form.resetFields();
    if (initialValues) form.setFieldsValue(initialValues as never);
    // Reset only when the drawer opens; a background refetch must not wipe typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, recordId]);

  const finish = async (values: V) => {
    setSaving(true);
    try {
      if ((await onSubmit(values, id.current)) !== false) onClose();
    } catch (err) {
      toast(friendlyError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      title={title}
      onClose={saving ? undefined : onClose}
      placement={mobile ? 'bottom' : 'right'}
      width={width}
      height="92%"
      forceRender
      styles={mobile ? { content: { borderRadius: '16px 16px 0 0' } } : undefined}
      footer={
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <Button onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="primary" loading={saving} onClick={() => form.submit()}>
            {submitLabel}
          </Button>
        </div>
      }
    >
      <Form<V> form={form} layout="vertical" onFinish={finish} disabled={saving} requiredMark="optional" scrollToFirstError>
        {children}
        {/* Enter submits from any single-line field. */}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </Form>
    </Drawer>
  );
}

/** Currency input whose form value is in minor units (centavos). */
export function MoneyInput({
  value,
  onChange,
  currency = 'BRL',
  ...rest
}: Omit<InputNumberProps<number>, 'value' | 'onChange'> & { value?: number | null; onChange?: (minor: number | null) => void; currency?: string }) {
  const precision = fromMinor(1, currency) === 1 ? 0 : 2;
  // Stable identities: rc-input-number reformats the focused input whenever formatter changes.
  const formatter = useCallback<NonNullable<InputNumberProps<number>['formatter']>>((v, { userTyping, input }) => formatMoneyInput(v ?? '', precision, userTyping, input), [precision]);
  const parser = useCallback((d: string | undefined) => parseMoneyInput(d, precision) as unknown as number, [precision]);
  return (
    <InputNumber<number>
      min={0}
      precision={precision}
      formatter={formatter}
      parser={parser}
      prefix={currency === 'BRL' ? 'R$' : currency}
      inputMode="decimal"
      style={{ width: '100%' }}
      {...rest}
      value={value == null ? null : fromMinor(value, currency)}
      onChange={(v) => onChange?.(v == null ? null : toMinor(v, currency))}
    />
  );
}

/** Options for a Select backed by a query; `args` null skips the call. */
export function useOptions<T>(id: string, args: Record<string, unknown> | null, toOption: (row: T) => { value: string; label: string }) {
  const [state, setState] = useState<{ rows: T[]; loading: boolean }>({ rows: [], loading: false });
  const key = args && JSON.stringify(args);
  useEffect(() => {
    if (key == null) return;
    // Only the newest request may write: a reload can overtake the one before it.
    let latest = 0;
    const load = () => {
      const n = ++latest;
      setState((s) => ({ ...s, loading: true }));
      query<T>(id, JSON.parse(key)).then(
        (r) => n === latest && setState({ rows: r.rows, loading: false }),
        (err) => {
          if (n !== latest) return;
          setState({ rows: [], loading: false });
          toast(friendlyError(err), 'error');
        },
      );
    };
    load();
    window.addEventListener(CHANGED_EVENT, load);
    return () => {
      latest = -1;
      window.removeEventListener(CHANGED_EVENT, load);
    };
  }, [id, key]);
  return { rows: state.rows, loading: state.loading, options: state.rows.map(toOption) };
}

function openUrl(url: string) {
  const origin = getShellOrigin();
  if (origin && window.parent !== window) window.parent.postMessage({ type: 'flutics:open', url }, origin);
  else window.open(url, '_blank', 'noopener');
}

/** Opens a page of another Flutics app in a new tab (the iframe cannot navigate the shell). */
export function openApp(app: string, path = '/') {
  const own = shellHref('/');
  openUrl(own.includes(`/apps/${config.app}`) ? own.replace(`/apps/${config.app}`, `/apps/${app}`).replace(/\/$/, '') + path : `/apps/${app}${path}`);
}

/** Opens a record of another app (its manifest `links:`) in a new tab. */
export async function openRecordTab(app: string, type: string, id: string | number) {
  try {
    openUrl(await recordHref(app, type, id));
  } catch (e) {
    toast(e instanceof Error ? e.message : t('Could not open the record'), 'error');
  }
}
