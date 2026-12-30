import { useCallback, useEffect, useState } from 'react';
import { t } from '../i18n';
import { Alert, Button, Popconfirm, theme } from 'antd';
import { InstagramOutlined, LinkOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { InboxChannelRow } from '../flutics-ui';
import { EmptyState, ErrorState, PageHeader, Pill, friendlyError, queryFallback, useRefetchOnChange, useRun } from '../flutics-ui';
import { DataTable } from '../components/DataTable';
import { CHANNEL_STATUS } from '../utils/labels';
import { disconnectAccount, loadConnections, startConnect, type Loaded, type MetaConnection } from '../utils/meta';

type Row = MetaConnection & { id: string };

export function ConnectionsPage() {
  const { token } = theme.useToken();
  const channels = useQuery<InboxChannelRow>('channels_list', {});
  useRefetchOnChange(channels);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const { runTask, busy } = useRun();

  const reload = useCallback(() => {
    loadConnections().then(
      (l) => {
        setLoaded(l);
        setError(null);
        if (!('unavailable' in l)) void channels.refetch();
      },
      (e) => setError(friendlyError(e)),
    );
  }, [channels.refetch]);
  useEffect(reload, []);
  // The user approves at Meta in another tab; list again when they come back.
  useEffect(() => {
    // Not during a connect or disconnect: a stale list could undo its channel update.
    const onFocus = () => !busy && !(loaded && 'unavailable' in loaded) && reload();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [reload, busy, loaded]);

  const fallback = queryFallback(channels, t('Connections'));
  if (fallback) return fallback;
  if (error && !loaded) return <ErrorState description={error} onRetry={reload} />;

  if (loaded && 'unavailable' in loaded) {
    return (
      <>
        <PageHeader
          title={t('Connections')}
          subtitle={t('Instagram accounts linked to this inbox by Meta.')}
          extra={
            <Button type="primary" icon={<InstagramOutlined />} disabled>
              {t('Connect Instagram')}
            </Button>
          }
        />
        <EmptyState
          icon={<InstagramOutlined />}
          title={t('Instagram is not available on this server')}
          description={t('The Meta integration is not enabled in this environment. Ask the platform administrator to configure it before connecting accounts.')}
        />
      </>
    );
  }

  const statusOf = (id: string) => channels.rows.find((c) => c.kind === 'instagram' && c.external_account_id === id)?.status;
  const rows: Row[] = (loaded?.connections ?? []).map((c) => ({ ...c, id: c.account_id }));
  const admin = loaded?.admin ?? false;

  return (
    <>
      <PageHeader
        title={t('Connections')}
        subtitle={t('Instagram accounts linked to this inbox by Meta.')}
        extra={
          <Button
            type="primary"
            icon={<InstagramOutlined />}
            disabled={!admin}
            loading={busy === 'connect'}
            onClick={() =>
              runTask('connect', async () => {
                const r = await startConnect();
                setBlocked(r.opened ? null : r.url);
              })
            }
          >
            {t('Connect Instagram')}
          </Button>
        }
      />
      {!admin && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={t('Only organization administrators manage connections')}
          description={t('Ask an administrator to connect or disconnect Instagram accounts. Conversations already connected keep working.')}
        />
      )}
      {!!loaded?.unsynced && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={t('Messages from this account do not reach the inbox yet')}
          description={t('The account channel could not be created. Ask someone in the sales-manager group to open this screen, or add the channel in Channels.')}
        />
      )}
      {blocked && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={t('The browser blocked the new tab')}
          description={
            <a href={blocked} target="_blank" rel="noopener noreferrer">
              {t('Open Meta authorization')}
            </a>
          }
        />
      )}
      {error && <Alert type="error" showIcon style={{ marginBottom: 16 }} message={error} />}
      <DataTable
        rows={rows}
        loading={!loaded}
        empty={{
          icon: <LinkOutlined />,
          title: admin ? t('No connected accounts') : t('No connections to show'),
          description: admin
            ? t('Connect an Instagram account to receive messages here. After authorizing on Meta, come back to this screen.')
            : t('An organization administrator must connect the Instagram account.'),
          ...(admin
            ? {
                action: {
                  label: t('Connect Instagram'),
                  onClick: () =>
                    runTask('connect', async () => {
                      const r = await startConnect();
                      setBlocked(r.opened ? null : r.url);
                    }),
                },
              }
            : {}),
        }}
        columns={[
          { title: t('Account'), dataIndex: 'name', render: (v: string) => <strong style={{ fontWeight: 550 }}>{v}</strong> },
          { title: t('Meta ID'), dataIndex: 'account_id', render: (v: string) => <span style={{ color: token.colorTextSecondary }}>{v}</span> },
          { title: t('Status'), dataIndex: 'account_id', render: (v: string) => <Status s={statusOf(v)} /> },
          { title: '', key: 'x', align: 'right', render: (_: unknown, r: Row) => <Disconnect row={r} disabled={!admin} busy={busy === r.id} onConfirm={() => runTask(r.id, () => disconnectAccount(r.id).then(reload), t('Account disconnected'))} /> },
        ]}
        card={(r) => (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span>
              <strong>{r.name}</strong>
              <div style={{ fontSize: 13, color: token.colorTextSecondary }}>{r.account_id}</div>
            </span>
            <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
              <Status s={statusOf(r.account_id)} />
              <Disconnect row={r} disabled={!admin} busy={busy === r.id} onConfirm={() => runTask(r.id, () => disconnectAccount(r.id).then(reload), t('Account disconnected'))} />
            </span>
          </div>
        )}
      />
    </>
  );
}

const Status = ({ s }: { s?: string }) => <Pill tone={s ? CHANNEL_STATUS[s]?.tone : 'success'}>{s ? (CHANNEL_STATUS[s]?.label ?? s) : t('Connected')}</Pill>;

function Disconnect({ row, disabled, busy, onConfirm }: { row: Row; disabled: boolean; busy: boolean; onConfirm: () => void }) {
  return (
    <Popconfirm
      title={t('Disconnect {{name}}?', { name: row.name })}
      description={t('The inbox stops receiving and sending messages for this account.')}
      okText={t('Disconnect')}
      okButtonProps={{ danger: true }}
      cancelText={t('Cancel')}
      onConfirm={onConfirm}
      disabled={disabled}
    >
      <Button danger size="small" disabled={disabled} loading={busy} onClick={(e) => e.stopPropagation()}>
        {t('Disconnect')}
      </Button>
    </Popconfirm>
  );
}
