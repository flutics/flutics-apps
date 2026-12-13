import { FluticsError, action, connectMeta, disconnectMeta, listMetaConnections } from '@flutics/sdk';

export type MetaConnection = { account_id: string; name: string };

/** admin=false: core refuses the call because the user is not an organization administrator. */
export type Loaded = { admin: boolean; connections: MetaConnection[] };

const notAdmin = (e: unknown) => e instanceof FluticsError && e.status === 403 && /administrator/i.test(e.message);

// Each listed account gets an inbox channel, which inbox_meta_event needs to store its messages.
export async function loadConnections(): Promise<Loaded> {
  let res;
  try {
    res = await listMetaConnections();
  } catch (e) {
    if (notAdmin(e)) return { admin: false, connections: [] };
    throw e;
  }
  for (const c of res.connections) await action('sync_meta_channel', { account_id: c.account_id, name: c.name, connected: true });
  return { admin: true, connections: res.connections };
}

/** Returns the OAuth URL and whether the new tab opened (a popup blocker returns null). */
export async function startConnect(open: (url: string, target: string, features: string) => unknown = window.open.bind(window)) {
  const { url } = await connectMeta();
  if (!/^https:\/\//i.test(url)) throw new Error('A Meta devolveu um link de conexão inválido.');
  return { url, opened: !!open(url, '_blank', 'noopener') };
}

export async function disconnectAccount(accountId: string) {
  await disconnectMeta(accountId);
  await action('sync_meta_channel', { account_id: accountId, name: '', connected: false });
}
