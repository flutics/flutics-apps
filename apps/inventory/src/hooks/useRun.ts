import { useCallback, useEffect, useState } from 'react';
import { action, toast } from '@flutics/sdk';
import { friendlyError } from '../utils/labels';

type Refetchable = { refetch: () => Promise<unknown> };

/** Fired after any successful action so shell counters (sidebar, tab bar) reload. */
export const CHANGED_EVENT = 'inventory:changed';

export function useRefetchOnChange(q: Refetchable) {
  const { refetch } = q;
  useEffect(() => {
    const fn = () => void refetch();
    window.addEventListener(CHANGED_EVENT, fn);
    return () => window.removeEventListener(CHANGED_EVENT, fn);
  }, [refetch]);
}

export type RunOptions = {
  success?: string;
  /** Queries to reload after success; the SDK never refetches on its own. */
  refetch?: Refetchable[];
  /** Deliver queued stock-alert e-mails (movements, receipts). */
  flushAlerts?: boolean;
  /** Busy key; defaults to the action id. Use a row key so only that row spins. */
  key?: string;
};

// Each call sends one pending e-mail and fails with NOTHING_TO_SEND when the outbox is empty.
async function flushAlertEmails() {
  // ponytail: fixed cap instead of tracking the outbox size; 20 covers any single movement.
  for (let i = 0; i < 20; i++) {
    try {
      await action('flush_stock_alert_emails', {});
    } catch {
      return;
    }
  }
}

/** Action runner with pt-BR error toasts, refetch and a shared busy flag. */
export function useRun() {
  const [busy, setBusy] = useState<string | null>(null);
  const run = useCallback(async <T = Record<string, unknown>>(id: string, args: Record<string, unknown>, opts: RunOptions = {}) => {
    setBusy(opts.key ?? id);
    try {
      const res = await action<T>(id, args);
      if (opts.flushAlerts) await flushAlertEmails();
      if (opts.success) toast(opts.success);
      await Promise.all((opts.refetch ?? []).map((q) => q.refetch()));
      window.dispatchEvent(new Event(CHANGED_EVENT));
      return res;
    } catch (err) {
      toast(friendlyError(err), 'error');
      return null;
    } finally {
      setBusy(null);
    }
  }, []);
  return { run, busy };
}

/** Saves one field for an InlineField: rejects on failure (the field rolls back and toasts), reloads on success. */
export async function saveField(id: string, args: Record<string, unknown>, refetch: Refetchable[] = []) {
  await action(id, args);
  window.dispatchEvent(new Event(CHANGED_EVENT));
  // The write committed; a failed reload must not roll the field back.
  await Promise.allSettled(refetch.map((q) => q.refetch()));
}
