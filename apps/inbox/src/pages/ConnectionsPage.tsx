import { useCallback, useEffect, useState } from 'react';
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

  const fallback = queryFallback(channels, 'Conexões');
  if (fallback) return fallback;
  if (error && !loaded) return <ErrorState description={error} onRetry={reload} />;

  if (loaded && 'unavailable' in loaded) {
    return (
      <>
        <PageHeader
          title="Conexões"
          subtitle="Contas do Instagram ligadas a esta caixa de entrada pela Meta."
          extra={
            <Button type="primary" icon={<InstagramOutlined />} disabled>
              Conectar Instagram
            </Button>
          }
        />
        <EmptyState
          icon={<InstagramOutlined />}
          title="Instagram não está disponível neste servidor"
          description="A integração com a Meta não está habilitada neste ambiente. Peça ao administrador da plataforma para configurá-la antes de conectar contas."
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
        title="Conexões"
        subtitle="Contas do Instagram ligadas a esta caixa de entrada pela Meta."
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
            Conectar Instagram
          </Button>
        }
      />
      {!admin && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Só administradores da organização gerenciam conexões"
          description="Peça a um administrador para conectar ou desconectar contas do Instagram. As conversas já conectadas continuam funcionando."
        />
      )}
      {!!loaded?.unsynced && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="As mensagens desta conta ainda não chegam à caixa de entrada"
          description="Não foi possível criar o canal da conta. Peça a alguém do grupo sales-manager para abrir esta tela, ou cadastre o canal em Canais."
        />
      )}
      {blocked && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="O navegador bloqueou a nova aba"
          description={
            <a href={blocked} target="_blank" rel="noopener noreferrer">
              Abrir a autorização da Meta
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
          title: admin ? 'Nenhuma conta conectada' : 'Nenhuma conexão para mostrar',
          description: admin
            ? 'Conecte uma conta do Instagram para receber mensagens aqui. Depois de autorizar na Meta, volte a esta tela.'
            : 'Um administrador da organização precisa conectar a conta do Instagram.',
          ...(admin
            ? {
                action: {
                  label: 'Conectar Instagram',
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
          { title: 'Conta', dataIndex: 'name', render: (v: string) => <strong style={{ fontWeight: 550 }}>{v}</strong> },
          { title: 'Id na Meta', dataIndex: 'account_id', render: (v: string) => <span style={{ color: token.colorTextSecondary }}>{v}</span> },
          { title: 'Status', dataIndex: 'account_id', render: (v: string) => <Status s={statusOf(v)} /> },
          { title: '', key: 'x', align: 'right', render: (_: unknown, r: Row) => <Disconnect row={r} disabled={!admin} busy={busy === r.id} onConfirm={() => runTask(r.id, () => disconnectAccount(r.id).then(reload), 'Conta desconectada')} /> },
        ]}
        card={(r) => (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span>
              <strong>{r.name}</strong>
              <div style={{ fontSize: 13, color: token.colorTextSecondary }}>{r.account_id}</div>
            </span>
            <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
              <Status s={statusOf(r.account_id)} />
              <Disconnect row={r} disabled={!admin} busy={busy === r.id} onConfirm={() => runTask(r.id, () => disconnectAccount(r.id).then(reload), 'Conta desconectada')} />
            </span>
          </div>
        )}
      />
    </>
  );
}

const Status = ({ s }: { s?: string }) => <Pill tone={s ? CHANNEL_STATUS[s]?.tone : 'success'}>{s ? (CHANNEL_STATUS[s]?.label ?? s) : 'Conectada'}</Pill>;

function Disconnect({ row, disabled, busy, onConfirm }: { row: Row; disabled: boolean; busy: boolean; onConfirm: () => void }) {
  return (
    <Popconfirm
      title={`Desconectar ${row.name}?`}
      description="A caixa de entrada deixa de receber e enviar mensagens por esta conta."
      okText="Desconectar"
      okButtonProps={{ danger: true }}
      cancelText="Cancelar"
      onConfirm={onConfirm}
      disabled={disabled}
    >
      <Button danger size="small" disabled={disabled} loading={busy} onClick={(e) => e.stopPropagation()}>
        Desconectar
      </Button>
    </Popconfirm>
  );
}
