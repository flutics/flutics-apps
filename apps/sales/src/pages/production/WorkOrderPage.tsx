import { t } from '../../i18n';
import { useState } from 'react';
import { Button, InputNumber, Popconfirm, Select, Table, theme } from 'antd';
import { action, Link, useQuery } from '@flutics/sdk';
import { localizedList, useRefetchOnChange } from '../../flutics-ui';
import { EmptyState, Field, PageHeader, Panel, Pill, StatGrid, queryFallback } from '../../components/ui';
import { formatMinor, tabularNums } from '../../utils/formatMoney';
import { formatDatePt, formatQty } from '../../utils/labels';
import { WO_STATUS, delayDays, isLate, toCost, toWorkOrder, todayIso, unitMargin, type CapacityRow, type CostRow, type MaterialRow, type TimeRow, type WoStatus, type WorkOrder, type WorkOrderRow } from './model';
import { useRun } from './actions';
import { WoPill } from './shared';

const num = { align: 'right' as const, onCell: () => ({ style: tabularNums }) };
const dash = (d: string | null) => (d ? formatDatePt(d) : '—');
const NEXT: Partial<Record<WoStatus, { action: string; label: string; done: string }>> = localizedList({
  planned: { action: 'release_work_order', label: 'Release for separation', done: 'Order released' },
  released: { action: 'start_work_order', label: 'Start production', done: 'Production started' },
  in_production: { action: 'send_to_qc', label: 'Submit to quality', done: 'Order sent to quality' },
});

export function WorkOrderPage({ id }: { id: string }) {
  const { token } = theme.useToken();
  const head = useQuery<WorkOrderRow>('production_work_orders', { work_order_id: id });
  const costQ = useQuery<CostRow>('production_cost', { work_order_id: id });
  const timeQ = useQuery<TimeRow>('production_time', { work_order_id: id });
  const matQ = useQuery<MaterialRow>('production_materials', { work_order_id: id });
  for (const q of [head, costQ, timeQ, matQ]) useRefetchOnChange(q); // eslint-disable-line react-hooks/rules-of-hooks -- fixed list
  const fallback = queryFallback(head, t('Work order'));
  if (fallback) return fallback;
  if (!head.rows[0]) return <EmptyState title={t('Order not found')} description={t('It may have been canceled or removed.')} />;
  const w = toWorkOrder(head.rows[0]);
  const c = toCost(costQ.rows[0]);
  const today = todayIso();
  const late = isLate(w, today);
  const delay = delayDays(w, today);
  const margin = unitMargin(w.line_unit_price_minor, c?.perUnit ?? null);
  const dates: Record<WoStatus, string | null> = { planned: w.created_at, released: w.released_at, in_production: w.actual_start, qc: w.qc_at, done: w.actual_end };
  const now = w.status;
  const split = c ? [
    { label: t('Materials'), v: c.materials, color: token.colorPrimary },
    { label: t('Labor'), v: c.labor, color: token.colorTextTertiary },
    { label: t('Machines'), v: c.machine, color: token.colorWarning },
    { label: t('Indirect'), v: c.overhead, color: token.colorInfo },
  ] : [];

  return (
    <>
      <PageHeader
        back={{ to: '/producao', label: t('Work orders') }}
        title={w.number}
        subtitle={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><WoPill status={w.status} />{late && delay != null && <Pill tone="danger">{delay === 1 ? t('Late by {{n}} day', { n: delay }) : t('Late by {{n}} days', { n: delay })}</Pill>}{w.product} · {formatQty(w.qty)} un.</span>}
      />
      <div style={{ display: 'grid', gap: 16 }}>
        <Panel title={t('Progress')}>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 16 }}>
            {WO_STATUS.map((s, i) => {
              const reached = i <= WO_STATUS.findIndex((x) => x.key === now);
              return (
                <li key={s.key} aria-current={s.key === now ? 'step' : undefined}>
                  <div style={{ height: 6, borderRadius: 6, marginBottom: 8, background: reached ? (s.key === 'done' ? token.colorSuccess : token.colorPrimary) : token.colorFillSecondary }} />
                  <div style={{ fontWeight: s.key === now ? 600 : 500, color: reached ? token.colorText : token.colorTextTertiary }}>{s.label}</div>
                  <div style={{ fontSize: 12, color: token.colorTextSecondary, ...tabularNums }}>{reached ? dash(dates[s.key]) : t('Pending')}</div>
                </li>
              );
            })}
          </ol>
          <Steps w={w} materialsCost={c && !c.frozen ? c.materials : null} />
        </Panel>

        <Panel title={t('Costs')}>
          {c ? (
            <>
              <StatGrid min={150}>
                <Field label={c.frozen ? t('Final cost') : t('Cost so far')}>{formatMinor(c.total)}</Field>
                <Field label={t('Cost per unit')}>{formatMinor(c.perUnit)}</Field>
                <Field label={t('Produced')}>{t('{{produced}} of {{total}} un.', { produced: formatQty(w.produced_qty), total: formatQty(w.qty) })}</Field>
                {w.line_unit_price_minor != null && <Field label={t('Sale price per unit.')}>{formatMinor(Math.round(w.line_unit_price_minor))}</Field>}
                {w.line_unit_price_minor != null && <Field label={t('Margin per un. (before delivery and taxes)')}>{formatMinor(margin)}</Field>}
              </StatGrid>
              {c.total > 0 && (
                <div style={{ marginTop: 16 }}>
                  <div role="img" aria-label={split.map((s) => `${s.label}: ${Math.round((s.v / c.total) * 100)}%`).join(', ')} style={{ display: 'flex', height: 10, borderRadius: 10, overflow: 'hidden', gap: 2 }}>
                    {split.filter((s) => s.v > 0).map((s) => <div key={s.label} style={{ flex: s.v, background: s.color }} />)}
                  </div>
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 8, fontSize: 12, color: token.colorTextSecondary, ...tabularNums }}>
                    {split.map((s) => <span key={s.label} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><span style={{ width: 10, height: 10, borderRadius: 2, background: s.color }} />{s.label} {formatMinor(s.v)} · {Math.round((s.v / c.total) * 100)}%</span>)}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div style={{ fontSize: 13, color: token.colorTextSecondary }}>{t('Costs appear for production, administration and management.')}</div>
          )}
          {w.order_id ? (
            <div style={{ marginTop: 16, fontSize: 13 }}>
              {t('Order item')} <Link to={`/acompanhamento/${w.order_id}`}>{w.order_number}</Link> · {w.customer}. {t('When this order is completed, the item moves from In production to Awaiting delivery in tracking.')}
            </div>
          ) : (
            <div style={{ marginTop: 16, fontSize: 13, color: token.colorTextSecondary }}>{t('Stock replenishment, without sales order.')}</div>
          )}
        </Panel>

        <Panel title={t('Materials')} padded={false} style={{ overflow: 'hidden' }}>
          <Table<MaterialRow>
            size="middle"
            pagination={false}
            rowKey="item_id"
            dataSource={matQ.rows}
            scroll={{ x: 720 }}
            locale={{ emptyText: <EmptyState title={t('No material reserved or consumed')} description={t('Reservations and assembly issues from Stock linked to the order line appear here.')} /> }}
            columns={[
              { title: 'Item', key: 'i', render: (_: unknown, m) => (<><div style={{ fontWeight: 600 }}>{m.name}</div><div style={{ fontSize: 12, color: token.colorTextTertiary }}>{m.sku}</div></>) },
              { title: t('Reserved'), key: 'r', ...num, render: (_: unknown, m) => formatQty(Number(m.reserved_qty), m.uom) },
              { title: t('Consumed'), key: 'c', ...num, render: (_: unknown, m) => formatQty(Number(m.consumed_qty), m.uom) },
              { title: t('Unit cost.'), key: 'u', ...num, render: (_: unknown, m) => formatMinor(Number(m.unit_cost_minor)) },
              { title: t('Cost consumed'), key: 't', ...num, render: (_: unknown, m) => formatMinor(Number(m.cost_minor)) },
            ]}
            summary={c && matQ.rows.length ? () => <SummaryRow cols={4} label={t('Materials')} value={formatMinor(c.materials)} /> : undefined}
          />
        </Panel>

        <TimePanel w={w} rows={timeQ.rows} cost={c} />

        <Panel title={t('Schedule')} padded={false} style={{ overflow: 'hidden' }}>
          <Table
            size="middle"
            pagination={false}
            rowKey="k"
            scroll={{ x: 480 }}
            dataSource={[
              { k: 's', label: t('Home'), plan: w.planned_start, real: w.actual_start },
              { k: 'e', label: t('Delivery'), plan: w.planned_end, real: w.actual_end },
            ]}
            columns={[
              { title: '', dataIndex: 'label' },
              { title: t('Planned'), key: 'p', render: (_: unknown, r) => dash(r.plan) },
              { title: 'Real', key: 'r', render: (_: unknown, r) => dash(r.real) },
              { title: t('Difference'), key: 'd', render: (_: unknown, r) => { if (!r.real || !r.plan) return '—'; const d = Math.round((Date.parse(r.real) - Date.parse(r.plan)) / 86_400_000); return d === 0 ? t('On time') : d > 0 ? t('{{n}} d late', { n: d }) : t('{{n}} d early', { n: -d }); } },
            ]}
          />
        </Panel>
      </div>
    </>
  );
}

/** Stage buttons and the reported output; the server refuses any step out of order. */
function Steps({ w, materialsCost }: { w: WorkOrder; materialsCost: number | null }) {
  const { busy, run } = useRun();
  const [qty, setQty] = useState<number | null>(null);
  const next = NEXT[w.status];
  const step = (name: string, args: Record<string, unknown>, done: string) => run(() => action(`production.${name}`, { id: w.id, ...args }), done);
  if (w.status === 'done') return null;
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 16 }}>
      {next && <Button type="primary" disabled={busy || (w.status === 'in_production' && w.produced_qty <= 0)} onClick={() => step(next.action, {}, next.done)}>{next.label}</Button>}
      {w.status === 'qc' && materialsCost != null && <Button type="primary" disabled={busy} onClick={() => step('complete_work_order', { materials_cost_minor: materialsCost }, t('Order completed and cost frozen'))}>{t('Approve and complete')}</Button>}
      {w.status === 'in_production' && (
        <>
          <InputNumber aria-label={t('Produced quantity')} min={0} max={w.qty * 2} precision={0} placeholder={t('Produced')} value={qty} onChange={setQty} style={{ width: 130 }} />
          <Button disabled={busy || qty == null} onClick={() => run(() => action('production.report_output', { id: w.id, produced_qty: qty }), t('Improved production'))}>{t('Record production')}</Button>
        </>
      )}
      <Popconfirm title={t('Cancel this order?')} okText={t('Cancel order')} cancelText={t('Back')} onConfirm={() => step('cancel_work_order', {}, t('Order canceled'))}>
        <Button danger disabled={busy} style={{ marginLeft: 'auto' }}>{t('Cancel order')}</Button>
      </Popconfirm>
    </div>
  );
}

function TimePanel({ w, rows, cost }: { w: WorkOrder; rows: TimeRow[]; cost: ReturnType<typeof toCost> }) {
  const { token } = theme.useToken();
  const resources = useQuery<CapacityRow>('production_capacity');
  const { busy, run } = useRun();
  const [res, setRes] = useState<string>();
  const [hours, setHours] = useState<number | null>(null);
  const options = [...new Map(resources.rows.map((r) => [r.key, r.name])).entries()].map(([value, label]) => ({ value, label }));
  const open = w.status === 'in_production' || w.status === 'qc';
  const log = () => run(async () => { await action('production.log_time', { work_order_id: w.id, resource_key: res, hours, client_ref: crypto.randomUUID() }); setHours(null); }, t('Logged hours'));
  return (
    <Panel title={t('Hours and machines')} padded={false} style={{ overflow: 'hidden' }}>
      <Table<TimeRow>
        size="middle"
        pagination={false}
        rowKey="id"
        dataSource={rows}
        scroll={{ x: 800 }}
        locale={{ emptyText: <EmptyState title={t('No times indicated')} description={t('Labor and machine hours are entered here at the current rates.')} /> }}
        columns={[
          { title: t('Resource'), key: 'n', render: (_: unknown, row) => row.resource_name ?? row.resource_key },
          { title: t('Worker'), key: 'w', render: (_: unknown, row) => row.worker_name ?? '—' },
          { title: t('Type'), key: 'k', render: (_: unknown, row) => (row.kind === 'machine' ? t('Machine') : t('Labor')) },
          { title: t('Date'), key: 'd', render: (_: unknown, row) => dash(row.work_date) },
          { title: t('Hours'), key: 'h', ...num, render: (_: unknown, row) => formatQty(Number(row.hours)) },
          { title: t('Hourly rate'), key: 'r', ...num, render: (_: unknown, row) => formatMinor(Number(row.rate_minor)) },
          { title: t('Indirect per hour'), key: 'o', ...num, render: (_: unknown, row) => formatMinor(Number(row.overhead_minor)) },
          { title: t('Cost'), key: 't', ...num, render: (_: unknown, row) => formatMinor(Math.round(Number(row.hours) * (Number(row.rate_minor) + Number(row.overhead_minor)))) },
        ]}
        summary={cost && rows.length ? () => <SummaryRow cols={7} label={t('Labor, machines and indirect costs')} value={formatMinor(cost.labor + cost.machine + cost.overhead)} /> : undefined}
      />
      {open && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: 12, borderTop: `1px solid ${token.colorBorderSecondary}` }}>
          <Select aria-label={t('Resource')} placeholder={t('Resource')} style={{ minWidth: 180 }} value={res} onChange={setRes} options={options} />
          <InputNumber aria-label={t('Hours')} min={0.25} max={24} step={0.25} placeholder={t('Hours')} value={hours} onChange={setHours} style={{ width: 110 }} />
          <Button disabled={busy || !res || hours == null} onClick={log}>{t('Log hours')}</Button>
        </div>
      )}
    </Panel>
  );
}

function SummaryRow({ cols, label, value }: { cols: number; label: string; value: string }) {
  return (
    <Table.Summary.Row>
      <Table.Summary.Cell index={0} colSpan={cols}><strong>{label}</strong></Table.Summary.Cell>
      <Table.Summary.Cell index={cols} align="right"><strong style={tabularNums}>{value}</strong></Table.Summary.Cell>
    </Table.Summary.Row>
  );
}
