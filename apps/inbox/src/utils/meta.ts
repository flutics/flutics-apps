import { FluticsError, action, connectMeta, disconnectMeta, listMetaConnections } from '@flutics/sdk';
import { t } from '../i18n';

export type MetaConnection = { account_id: string; name: string };

/** admin=false: core refuses the call because the user is not an organization administrator. */
export type Loaded =
  | { unavailable: true }
  | { admin: boolean; connections: MetaConnection[]; unsynced: number };

const notAdmin = (e: unknown) => e instanceof FluticsError && e.status === 403 && /administrator/i.test(e.message);

const metaUnavailable = (e: unknown) => e instanceof FluticsError && [404, 501, 503].includes(e.status);

// Each listed account gets an inbox channel, which inbox_meta_event needs to store its messages.
export async function loadConnections(): Promise<Loaded> {
  let res;
  try {
    res = await listMetaConnections();
  } catch (e) {
    if (notAdmin(e)) return { admin: false, connections: [], unsynced: 0 };
    if (metaUnavailable(e)) return { unavailable: true };
    throw e;
  }
  // Best effort per account: a failed write (for example the user lacks the sales-manager group)
  // must not hide the accounts or block a disconnect. The page tells the user.
  let unsynced = 0;
  for (const c of res.connections) {
    try {
      await action('sync_meta_channel', { account_id: c.account_id, name: c.name, connected: true });
    } catch {
      unsynced++;
    }
  }
  return { admin: true, connections: res.connections, unsynced };
}

/** Returns the OAuth URL and whether the new tab opened (a popup blocker returns null). */
export async function startConnect(open: (url: string, target: string) => unknown = window.open.bind(window)) {
  const { url } = await connectMeta();
  if (!/^https:\/\//i.test(url)) throw new Error(t('Meta returned an invalid connection link.'));
  // No 'noopener' feature: it makes window.open return null even when the tab opened.
  const win = open(url, '_blank') as { opener: unknown } | null;
  if (win) win.opener = null;
  return { url, opened: !!win };
}

export async function disconnectAccount(accountId: string) {
  await disconnectMeta(accountId);
  await action('sync_meta_channel', { account_id: accountId, name: '', connected: false });
}
