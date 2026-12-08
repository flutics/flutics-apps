import { useState } from 'react';
import { Button, InputNumber, Popconfirm, Select, Table, theme } from 'antd';
import { action, Link, useQuery } from '@flutics/sdk';
import { useRefetchOnChange } from '../../flutics-ui';
import { EmptyState, Field, PageHeader, Panel, Pill, StatGrid, queryFallback } from '../../components/ui';
import { formatMinor, tabularNums } from '../../utils/formatMoney';
import { formatDatePt, formatQty } from '../../utils/labels';
import { WO_STATUS, delayDays, isLate, toCost, toWorkOrder, todayIso, unitMargin, type CapacityRow, type CostRow, type MaterialRow, type TimeRow, type WoStatus, type WorkOrder, type WorkOrderRow } from './model';
import { useRun } from './actions';
import { WoPill } from './shared';

const num = { align: 'right' as const, onCell: () => ({ style: tabularNums }) };
const dash = (d: string | null) => (d ? formatDatePt(d) : '—');
const NEXT: Partial<Record<WoStatus, { action: string; label: string; done: string }>> = {
  planned: { action: 'release_work_order', label: 'Liberar para separação', done: 'Ordem liberada' },
  released: { action: 'start_work_order', label: 'Iniciar produção', done: 'Produção iniciada' },
  in_production: { action: 'send_to_qc', label: 'Enviar para qualidade', done: 'Ordem enviada para a qualidade' },
};

export function WorkOrderPage({ id }: { id: string }) {
  const { token } = theme.useToken();
  const head = useQuery<WorkOrderRow>('production_work_orders', { work_order_id: id });
  const costQ = useQuery<CostRow>('production_cost', { work_order_id: id });
  const timeQ = useQuery<TimeRow>('production_time', { work_order_id: id });
  const matQ = useQuery<MaterialRow>('production_materials', { work_order_id: id });
  for (const q of [head, costQ, timeQ, matQ]) useRefetchOnChange(q); // eslint-disable-line react-hooks/rules-of-hooks -- fixed list
  const fallback = queryFallback(head, 'Ordem de produção');
  if (fallback) return fallback;
  if (!head.rows[0]) return <EmptyState title="Ordem não encontrada" description="Ela pode ter sido cancelada ou removida." />;
  const w = toWorkOrder(head.rows[0]);
  const c = toCost(costQ.rows[0]);
  const today = todayIso();
  const late = isLate(w, today);
  const delay = delayDays(w, today);
  const margin = unitMargin(w.line_unit_price_minor, c?.perUnit ?? null);
  const dates: Record<WoStatus, string | null> = { planned: w.created_at, released: w.released_at, in_production: w.actual_start, qc: w.qc_at, done: w.actual_end };
  const now = w.status;
  const split = c ? [
    { label: 'Materiais', v: c.materials, color: token.colorPrimary },
    { label: 'Mão de obra', v: c.labor, color: token.colorTextTertiary },
    { label: 'Máquinas', v: c.machine, color: token.colorWarning },
    { label: 'Indiretos', v: c.overhead, color: token.colorInfo },
  ] : [];

  return (
    <>
      <PageHeader
        back={{ to: '/producao', label: 'Ordens de produção' }}
        title={w.number}
        subtitle={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><WoPill status={w.status} />{late && delay != null && <Pill tone="danger">Atrasada {delay} {delay === 1 ? 'dia' : 'dias'}</Pill>}{w.product} · {formatQty(w.qty)} un.</span>}
      />
      <div style={{ display: 'grid', gap: 16 }}>
        <Panel title="Andamento">
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 16 }}>
            {WO_STATUS.map((s, i) => {
              const reached = i <= WO_STATUS.findIndex((x) => x.key === now);
              return (
                <li key={s.key} aria-current={s.key === now ? 'step' : undefined}>
                  <div style={{ height: 6, borderRadius: 6, marginBottom: 8, background: reached ? (s.key === 'done' ? token.colorSuccess : token.colorPrimary) : token.colorFillSecondary }} />
                  <div style={{ fontWeight: s.key === now ? 600 : 500, color: reached ? token.colorText : token.colorTextTertiary }}>{s.label}</div>
                  <div style={{ fontSize: 12, color: token.colorTextSecondary, ...tabularNums }}>{reached ? dash(dates[s.key]) : 'Pendente'}</div>
                </li>
              );
            })}
          </ol>
          <Steps w={w} materialsCost={c && !c.frozen ? c.materials : null} />
        </Panel>

        <Panel title="Custos">
          {c ? (
            <>
              <StatGrid min={150}>
                <Field label={c.frozen ? 'Custo final' : 'Custo até agora'}>{formatMinor(c.total)}</Field>
                <Field label="Custo por unidade">{formatMinor(c.perUnit)}</Field>
                <Field label="Produzido">{formatQty(w.produced_qty)} de {formatQty(w.qty)} un.</Field>
                {w.line_unit_price_minor != null && <Field label="Preço de venda por un.">{formatMinor(Math.round(w.line_unit_price_minor))}</Field>}
                {w.line_unit_price_minor != null && <Field label="Margem por un. (antes de entrega e impostos)">{formatMinor(margin)}</Field>}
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
            <div style={{ fontSize: 13, color: token.colorTextSecondary }}>Os custos aparecem para produção, administração e diretoria.</div>
          )}
          {w.order_id ? (
            <div style={{ marginTop: 16, fontSize: 13 }}>
              Item do pedido <Link to={`/acompanhamento/${w.order_id}`}>{w.order_number}</Link> · {w.customer}. Quando esta ordem for concluída, o item passa da etapa Em produção para Aguardando entrega no acompanhamento.
            </div>
          ) : (
            <div style={{ marginTop: 16, fontSize: 13, color: token.colorTextSecondary }}>Reposição de estoque, sem pedido de venda.</div>
          )}
        </Panel>

        <Panel title="Materiais" padded={false} style={{ overflow: 'hidden' }}>
          <Table<MaterialRow>
            size="middle"
            pagination={false}
            rowKey="item_id"
            dataSource={matQ.rows}
            scroll={{ x: 720 }}
            locale={{ emptyText: <EmptyState title="Sem material reservado ou consumido" description="Reservas e saídas de montagem do Estoque ligadas à linha do pedido aparecem aqui." /> }}
            columns={[
              { title: 'Item', key: 'i', render: (_: unknown, m) => (<><div style={{ fontWeight: 600 }}>{m.name}</div><div style={{ fontSize: 12, color: token.colorTextTertiary }}>{m.sku}</div></>) },
              { title: 'Reservado', key: 'r', ...num, render: (_: unknown, m) => formatQty(Number(m.reserved_qty), m.uom) },
              { title: 'Consumido', key: 'c', ...num, render: (_: unknown, m) => formatQty(Number(m.consumed_qty), m.uom) },
              { title: 'Custo unit.', key: 'u', ...num, render: (_: unknown, m) => formatMinor(Number(m.unit_cost_minor)) },
              { title: 'Custo consumido', key: 't', ...num, render: (_: unknown, m) => formatMinor(Number(m.cost_minor)) },
            ]}
            summary={c && matQ.rows.length ? () => <SummaryRow cols={4} label="Materiais" value={formatMinor(c.materials)} /> : undefined}
          />
        </Panel>

        <TimePanel w={w} rows={timeQ.rows} cost={c} />

        <Panel title="Cronograma" padded={false} style={{ overflow: 'hidden' }}>
          <Table
            size="middle"
            pagination={false}
            rowKey="k"
            scroll={{ x: 480 }}
            dataSource={[
              { k: 's', label: 'Início', plan: w.planned_start, real: w.actual_start },
              { k: 'e', label: 'Entrega', plan: w.planned_end, real: w.actual_end },
            ]}
            columns={[
              { title: '', dataIndex: 'label' },
              { title: 'Planejado', key: 'p', render: (_: unknown, r) => dash(r.plan) },
              { title: 'Real', key: 'r', render: (_: unknown, r) => dash(r.real) },
              { title: 'Diferença', key: 'd', render: (_: unknown, r) => { if (!r.real || !r.plan) return '—'; const d = Math.round((Date.parse(r.real) - Date.parse(r.plan)) / 86_400_000); return d === 0 ? 'No prazo' : d > 0 ? `${d} d depois` : `${-d} d antes`; } },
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
      {w.status === 'qc' && materialsCost != null && <Button type="primary" disabled={busy} onClick={() => step('complete_work_order', { materials_cost_minor: materialsCost }, 'Ordem concluída e custo congelado')}>Aprovar e concluir</Button>}
      {w.status === 'in_production' && (
        <>
          <InputNumber aria-label="Quantidade produzida" min={0} max={w.qty * 2} precision={0} placeholder="Produzido" value={qty} onChange={setQty} style={{ width: 130 }} />
          <Button disabled={busy || qty == null} onClick={() => run(() => action('production.report_output', { id: w.id, produced_qty: qty }), 'Produção apurada')}>Apurar produção</Button>
        </>
      )}
      <Popconfirm title="Cancelar esta ordem?" okText="Cancelar ordem" cancelText="Voltar" onConfirm={() => step('cancel_work_order', {}, 'Ordem cancelada')}>
        <Button danger disabled={busy} style={{ marginLeft: 'auto' }}>Cancelar ordem</Button>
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
  const log = () => run(async () => { await action('production.log_time', { work_order_id: w.id, resource_key: res, hours, client_ref: crypto.randomUUID() }); setHours(null); }, 'Horas apontadas');
  return (
    <Panel title="Horas e máquinas" padded={false} style={{ overflow: 'hidden' }}>
      <Table<TimeRow>
        size="middle"
        pagination={false}
        rowKey="id"
        dataSource={rows}
        scroll={{ x: 800 }}
        locale={{ emptyText: <EmptyState title="Sem horas apontadas" description="As horas de mão de obra e de máquina entram aqui com as taxas do momento." /> }}
        columns={[
          { title: 'Recurso', key: 'n', render: (_: unknown, t) => t.resource_name ?? t.resource_key },
          { title: 'Quem', key: 'w', render: (_: unknown, t) => t.worker_name ?? '—' },
          { title: 'Tipo', key: 'k', render: (_: unknown, t) => (t.kind === 'machine' ? 'Máquina' : 'Mão de obra') },
          { title: 'Data', key: 'd', render: (_: unknown, t) => dash(t.work_date) },
          { title: 'Horas', key: 'h', ...num, render: (_: unknown, t) => formatQty(Number(t.hours)) },
          { title: 'Valor por hora', key: 'r', ...num, render: (_: unknown, t) => formatMinor(Number(t.rate_minor)) },
          { title: 'Indireto por hora', key: 'o', ...num, render: (_: unknown, t) => formatMinor(Number(t.overhead_minor)) },
          { title: 'Custo', key: 't', ...num, render: (_: unknown, t) => formatMinor(Math.round(Number(t.hours) * (Number(t.rate_minor) + Number(t.overhead_minor)))) },
        ]}
        summary={cost && rows.length ? () => <SummaryRow cols={7} label="Mão de obra, máquinas e indiretos" value={formatMinor(cost.labor + cost.machine + cost.overhead)} /> : undefined}
      />
      {open && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: 12, borderTop: `1px solid ${token.colorBorderSecondary}` }}>
          <Select aria-label="Recurso" placeholder="Recurso" style={{ minWidth: 180 }} value={res} onChange={setRes} options={options} />
          <InputNumber aria-label="Horas" min={0.25} max={24} step={0.25} placeholder="Horas" value={hours} onChange={setHours} style={{ width: 110 }} />
          <Button disabled={busy || !res || hours == null} onClick={log}>Apontar horas</Button>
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
