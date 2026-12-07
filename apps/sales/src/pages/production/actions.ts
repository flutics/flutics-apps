import { useState } from 'react';
import { toast } from '@flutics/sdk';
import { friendlyError, notifyChanged } from '../../flutics-ui';

/** One action at a time: a double click cannot run it twice. Refreshes the queries also after a failure, since the write may have landed before the response was lost. */
export function useRun() {
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      toast(ok);
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(false);
      notifyChanged();
    }
  };
  return { busy, run };
}
