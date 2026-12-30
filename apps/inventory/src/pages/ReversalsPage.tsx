import { t } from '../i18n';
import { localized } from '../flutics-ui';
import { useState } from 'react';
import { Button, Modal, Table } from 'antd';
import { DownloadOutlined, RollbackOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import { EmptyState, PageHeader, Panel, Pill, Sku, queryFallback, tabular } from '../components/ui';
import { useRefetchOnChange, useRun } from '../hooks/useRun';
import { exportCsv } from '../utils/exportCsv';
import { MOVEMENT_KIND, formatQty } from '../utils/labels';

type MovementKind = 'receipt' | 'issue' | 'transfer';
type Movement = { id: string; number: string; kind: MovementKind; item: string; sku: string; uom: string; qty: number; from_location: string | null; to_location: string | null; created_at: string; reversed: boolean };

const EFFECT: Record<MovementKind, (m: Movement) => string> = {
  receipt: (m) => t('Removes {{qty}} from {{location}}.', { qty: formatQty(m.qty, m.uom), location: m.to_location }),
  issue: (m) => t('Returns {{qty}} to {{location}}.', { qty: formatQty(m.qty, m.uom), location: m.from_location }),
  transfer: (m) => t('Returns {{qty}} from {{location}} to {{destination}}.', { qty: formatQty(m.qty, m.uom), location: m.to_location, destination: m.from_location }),
};
const TITLE: Record<MovementKind, string> = localized({ receipt: 'Reverse receipt', issue: 'Reverse exit', transfer: 'Reverse transfer' });

export function ReversalsPage() {
  const list = useQuery<Record<string, unknown>>('reversible_movements');
  useRefetchOnChange(list);
  const { run, busy } = useRun();
  const [target, setTarget] = useState<Movement | null>(null);

  const fallback = queryFallback(list, t('Reversals'));
  if (fallback) return fallback;
  const rows: Movement[] = list.rows.map((r) => ({ ...(r as Movement), qty: Number(r.qty) }));

  const reverse = async () => {
    if (!target) return;
    const res = await run('reverse_movement', { movement_id: target.id, reason: t('Reversal') }, { success: t('Reversal recorded'), refetch: [list] });
    if (res) setTarget(null);
  };

  const localDate = (v: string) => new Date(String(v)).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const exportMovimentacoesCsv = () => {
    void exportCsv(
      'movimentacoes.csv',
      [t('Number'), t('Type'), 'SKU', 'Item', t('Quantity'), 'Un.', t('From'), t('For'), t('Date'), t('Reversed')],
      rows.map((m) => [
        m.number,
        MOVEMENT_KIND[m.kind]?.label ?? m.kind,
        m.sku,
        m.item,
        m.qty,
        m.uom,
        m.from_location ?? '',
        m.to_location ?? '',
        localDate(m.created_at),
        m.reversed ? t('Yes') : t('No'),
      ]),
    );
  };

  return (
    <>
      <PageHeader
        eyebrow={t('Operation')}
        title={t('Reversals')}
        extra={
          <Button icon={<DownloadOutlined />} onClick={exportMovimentacoesCsv} disabled={!rows.length}>
            CSV
          </Button>
        }
      />
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        <Table<Movement>
          size="middle"
          pagination={false}
          dataSource={rows}
          rowKey="id"
          scroll={{ x: 680 }}
          locale={{ emptyText: <EmptyState title={t('No reversals')} description={t('Transaction reversals appear here.')} /> }}
          columns={[
            { title: t('Type'), dataIndex: 'kind', render: (k: MovementKind) => <Pill tone={MOVEMENT_KIND[k]?.tone ?? 'neutral'}>{MOVEMENT_KIND[k]?.label ?? k}</Pill> },
            { title: 'Item', key: 'n', render: (_: unknown, r) => <><div>{r.item}</div><Sku>{r.sku}</Sku></> },
            { title: t('Quantity'), dataIndex: 'qty', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => formatQty(v, r.uom) },
            { title: t('Location'), key: 'l', render: (_: unknown, r) => [r.from_location, r.to_location].filter(Boolean).join(' → ') },
            { title: t('Date'), dataIndex: 'created_at', render: (d: string) => new Date(d).toLocaleDateString('pt-BR') },
            { title: '', key: 'a', align: 'right', render: (_: unknown, r) => r.reversed ? <Pill tone="neutral">{t('Reversed')}</Pill> : <Button size="small" icon={<RollbackOutlined />} onClick={() => setTarget(r)}>{t('Reverse')}</Button> },
          ]}
        />
      </Panel>
      <Modal
        open={!!target}
        title={target ? TITLE[target.kind] : ''}
        okText={t('Reverse')}
        cancelText={t('Back')}
        okButtonProps={{ danger: true }}
        confirmLoading={busy === 'reverse_movement'}
        onCancel={() => setTarget(null)}
        onOk={reverse}
      >
        {target && <><div style={{ fontWeight: 600 }}>{target.item}</div><div>{EFFECT[target.kind](target)}</div></>}
      </Modal>
    </>
  );
}
