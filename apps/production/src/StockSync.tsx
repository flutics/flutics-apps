import { useState } from 'react';
import { t } from './i18n';
import { Button, Descriptions, InputNumber, Tag, Table } from 'antd';
import { action, query, toast, useQuery } from '@flutics/sdk';
import { stockLines } from './bom';
import { run } from './kit/backend';
import { brl } from './kit/charts';
import { fmtDate } from './kit/workspace';
import type { OrderRow } from './model';

const noLines = () => t('Order completed without a stock posting (no bill of materials with SKU or no recorded output).');
const completeInFlight = new Set<string>();

function actionDetail(e: unknown): string {
  if (e instanceof Error && e.message) return e.message.replace(/\.$/, '');
  return t('Could not complete the action.');
}

export async function completeWorkOrderWithStock(row: OrderRow, onDone?: () => void): Promise<void> {
  if (completeInFlight.has(row.id)) return;
  if (row.stage !== 'inspecao') {
    toast(t('Send the order to inspection before completing it.'), 'error');
    return;
  }
  completeInFlight.add(row.id);
  try {
    const { lines } = stockLines(row);
    if (lines.length) {
      try {
        await action('inventory.post_work_order_stock_v1', { ref: row.id, lines });
      } catch (e) {
        toast(actionDetail(e), 'error');
        return;
      }
    }
    let materialsCost: number;
    try {
      // The same aggregate complete_work_order re-checks; summing per-item rounded costs can differ by a cent.
      const cost = await query<{ materials_minor: number | string }>('work_order_cost', { work_order_id: row.id });
      materialsCost = Number(cost.rows[0]?.materials_minor ?? 0);
    } catch (e) {
      toast(t('Stock recorded, order still in inspection: {{error}}. Try completing it again.', { error: actionDetail(e) }), 'error');
      onDone?.();
      return;
    }
    try {
      await action('complete_work_order', { id: row.id, materials_cost_minor: materialsCost });
    } catch (e) {
      const msg = actionDetail(e);
      toast(/COST_CHANGED|consumo de material mudou/i.test(msg) ? t('Material consumption changed in Inventory; reload the order and try again.') : msg, 'error');
      onDone?.();
      return;
    }
    if (lines.length) {
      try {
        await action('mark_stock_synced', { id: row.id });
      } catch {
        toast(t('Order completed, but the stock synchronization could not be marked.'), 'error');
        onDone?.();
        return;
      }
    }
    toast(t('Order completed.'), 'success');
    onDone?.();
  } finally {
    completeInFlight.delete(row.id);
  }
}

export async function syncWorkOrderStock(row: OrderRow, onDone?: () => void): Promise<void> {
  const { lines } = stockLines(row);
  if (!lines.length) {
    toast(noLines(), 'error');
    onDone?.();
    return;
  }
  try {
    await action('inventory.post_work_order_stock_v1', { ref: row.id, lines });
    const marked = await run('mark_stock_synced', { id: row.id });
    if (marked) toast(t('Stock updated.'), 'success');
    onDone?.();
  } catch (e) {
    const detail = actionDetail(e);
    toast(t('Order completed. Stock not updated: {{detail}}. You can try again on the order.', { detail }), 'error');
    onDone?.();
  }
}

export function WorkOrderFlow({ row, onChanged }: { row: OrderRow; onChanged: () => void }) {
  const [qty, setQty] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  if (row.stage === 'concluida' || row.stage === 'cancelada') return null;

  const apurar = async () => {
    if (qty == null || qty < 0) return;
    setBusy(true);
    const progress = row.qty > 0 ? Math.min(100, Math.round((qty / row.qty) * 100)) : 0;
    const ok = await run('report_output', { id: row.id, produced_qty: qty, progress });
    setBusy(false);
    if (ok) onChanged();
  };

  const toQc = async () => {
    setBusy(true);
    const ok = await run('send_to_qc', { id: row.id });
    setBusy(false);
    if (ok) onChanged();
  };

  if (row.stage !== 'producao') return null;

  return (
    <div className="pr-wo-flow" style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      <InputNumber aria-label={t('Produced quantity')} min={0} precision={0} value={qty} onChange={setQty} style={{ width: 140 }} />
      <Button disabled={busy || qty == null} onClick={apurar}>{t('Record production')}</Button>
      {row.produced_qty > 0 && (
        <Button type="primary" disabled={busy} onClick={toQc}>{t('Send to inspection')}</Button>
      )}
    </div>
  );
}

export function WorkOrderStockSync({ row, onChanged }: { row: OrderRow; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  if (row.stage !== 'concluida' || row.sales_order_line_id || !row.bom) return null;
  const synced = row.stock_synced_at;
  if (!synced && !stockLines(row).lines.length) return null; // nothing to post: no pending state to show
  return (
    <div className="pr-stock-sync">
      <Tag color={synced ? 'success' : 'orange'}>
        {synced ? t('Stock updated on {{date}}', { date: fmtDate(synced) }) : t('Stock pending')}
      </Tag>
      {!synced && (
        <Button
          size="small"
          loading={busy}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await syncWorkOrderStock(row, onChanged);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t('Update stock')}
        </Button>
      )}
    </div>
  );
}

type MoveRow = { number: string | null; kind: string; sku: string | null; name: string | null; qty: number; unit_cost_minor: number | string | null; created_at: string };
type CostRow = {
  frozen: boolean;
  materials_minor: number | string;
  labor_minor: number | string;
  machine_minor: number | string;
  overhead_minor: number | string;
  total_minor: number | string;
  unit_cost_minor: number | string | null;
};

const kindLabel = (k: string) => (k === 'assembly_output' ? t('Finished product receipt') : t('Consumption'));

export function WorkOrderStockPanel({ row }: { row: OrderRow }) {
  const show = !!row.bom || row.stage === 'concluida';
  const movesQ = useQuery<MoveRow>('work_order_stock_movements', { work_order_id: row.id }, { enabled: show });
  const costQ = useQuery<CostRow>('work_order_cost', { work_order_id: row.id }, { enabled: show });
  if (!show) return null;

  const cost = costQ.rows[0];
  const n = (v: unknown) => Number(v ?? 0);

  return (
    <div className="pr-wo-stock" style={{ marginTop: 12 }}>
      <p><strong>{t('Stock and cost')}</strong></p>
      {!!movesQ.error && <p className="k-muted">{t('Could not load the movements.')} <Button size="small" onClick={() => movesQ.refetch()}>{t('Retry')}</Button></p>}
      {!movesQ.error && (
        <Table
          size="small"
          loading={movesQ.loading}
          pagination={false}
          rowKey={(r) => `${r.number}-${r.kind}-${r.created_at}`}
          dataSource={movesQ.rows}
          locale={{ emptyText: t('No stock movements for this order.') }}
          columns={[
            { title: t('Movement'), dataIndex: 'number', width: 96 },
            { title: t('Type'), dataIndex: 'kind', width: 168, render: kindLabel },
            { title: 'SKU', dataIndex: 'sku', width: 88, render: (v: string | null) => v ?? '—' },
            { title: t('Qty'), dataIndex: 'qty', width: 72, align: 'right' as const },
            { title: t('Unit cost'), dataIndex: 'unit_cost_minor', width: 96, align: 'right' as const, render: (v: number | string | null) => (v != null ? brl(n(v)) : '—') },
            {
              title: t('Total'),
              width: 96,
              align: 'right' as const,
              render: (_: unknown, r: MoveRow) => brl(Math.round(n(r.qty) * n(r.unit_cost_minor))),
            },
          ]}
        />
      )}
      {!!costQ.error && <p className="k-muted">{t('Could not load the cost.')}</p>}
      {cost && !costQ.error && (
        <Descriptions size="small" column={2} style={{ marginTop: 12 }}>
          <Descriptions.Item label={t('Materials')}>{brl(n(cost.materials_minor))}</Descriptions.Item>
          <Descriptions.Item label={t('Labor')}>{brl(n(cost.labor_minor))}</Descriptions.Item>
          <Descriptions.Item label={t('Machine')}>{brl(n(cost.machine_minor))}</Descriptions.Item>
          <Descriptions.Item label={t('Overhead')}>{brl(n(cost.overhead_minor))}</Descriptions.Item>
          <Descriptions.Item label={t('Total')}>{brl(n(cost.total_minor))}</Descriptions.Item>
          <Descriptions.Item label={t('Unit cost')}>{cost.unit_cost_minor != null ? brl(n(cost.unit_cost_minor)) : '—'}</Descriptions.Item>
          {cost.frozen && (
            <Descriptions.Item label=" " span={2}>
              <Tag>{t('Frozen cost')}</Tag>
            </Descriptions.Item>
          )}
        </Descriptions>
      )}
    </div>
  );
}
