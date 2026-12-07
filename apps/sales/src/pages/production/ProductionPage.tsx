import { useMemo, useState } from 'react';
import { Button, Checkbox, Input, Segmented, Select, Table, theme } from 'antd';
import { action, Link, useQuery } from '@flutics/sdk';
import { useRefetchOnChange } from '../../flutics-ui';
import { MetricStrip } from '../../components/MetricStrip';
import { ListSegmentTabs } from '../../components/ListSegmentTabs';
import { EmptyState, PageHeader, Panel, Pill, queryFallback } from '../../components/ui';
import { formatMinor, tabularNums } from '../../utils/formatMoney';
import { formatQty } from '../../utils/labels';
import { WO_STATUS, filterWorkOrders, isLate, todayIso, toWorkOrder, type WoFilter, type WorkOrder, type WorkOrderRow } from './model';
import { useRun } from './actions';
import { WoPill, dm, workOrderPath } from './shared';

type MakeLine = { line_id: string; line_no: number | string; order_id: string; order_number: string; promised_date: string | null; customer: string; product_code: string; product_name: string; qty: number | string };
const LIMIT = 500;

export function ProductionPage() {
  const { token } = theme.useToken();
  const [view, setView] = useState<'board' | 'list'>('board');
  const [f, setF] = useState<WoFilter>({ status: 'all', q: '', product: '', lateOnly: false });
  const result = useQuery<WorkOrderRow>('production_work_orders', { limit: LIMIT });
  const waiting = useQuery<MakeLine>('make_lines_without_work_order');
  useRefetchOnChange(result);
  useRefetchOnChange(waiting);
  const today = todayIso();
  const all = useMemo(() => result.rows.map(toWorkOrder), [result.rows]);
  // The board always shows every status column; the status tabs only narrow the list.
  const rows = useMemo(() => filterWorkOrders(all, { ...f, status: view === 'board' ? 'all' : f.status }, today), [all, f, view, today]);
  const products = useMemo(() => [...new Set(all.map((w) => w.product))].sort(), [all]);
  const fallback = queryFallback(result, 'Ordens de produção');
  if (fallback) return fallback;
  const open = all.filter((w) => w.status !== 'done');
  const late = open.filter((w) => isLate(w, today));
  const tabs = [{ key: 'all', label: `Todas · ${all.length}` }, ...WO_STATUS.map((s) => ({ key: s.key, label: `${s.label} · ${all.filter((w) => w.status === s.key).length}` }))];

  return (
    <>
      <PageHeader title="Ordens de produção" subtitle="O que está sendo fabricado, para qual pedido e quanto está custando." />
      <MetricStrip
        items={[
          { label: 'Ordens abertas', value: String(open.length) },
          { label: 'Em produção', value: String(all.filter((w) => w.status === 'in_production').length) },
          { label: 'Atrasadas', value: String(late.length), emphasize: late.length ? 'danger' : 'default' },
          { label: 'Peças a fabricar', value: formatQty(open.reduce((s, w) => s + Math.max(w.qty - w.produced_qty, 0), 0)) },
        ]}
      />
      {waiting.rows.length > 0 && <WaitingLines lines={waiting.rows} />}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', margin: '16px 0' }}>
        <Input.Search allowClear aria-label="Buscar ordem" placeholder="Ordem, pedido ou cliente" style={{ width: 260, maxWidth: '100%' }} value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <Select aria-label="Produto" allowClear placeholder="Todos os produtos" style={{ minWidth: 220 }} value={f.product || undefined} onChange={(v) => setF({ ...f, product: v ?? '' })} options={products.map((value) => ({ value, label: value }))} />
        <Checkbox checked={f.lateOnly} onChange={(e) => setF({ ...f, lateOnly: e.target.checked })}>Só atrasadas</Checkbox>
        <Segmented style={{ marginLeft: 'auto' }} aria-label="Visualização" value={view} onChange={(v) => setView(v as 'board' | 'list')} options={[{ value: 'board', label: 'Quadro' }, { value: 'list', label: 'Lista' }]} />
      </div>
      {all.length >= LIMIT && <div style={{ fontSize: 12, color: token.colorTextTertiary, marginBottom: 8 }}>Mostrando as {LIMIT} ordens mais urgentes.</div>}
      {view === 'list' && (
        <div style={{ marginBottom: 16 }}>
          <ListSegmentTabs tabs={tabs} active={f.status} onChange={(k) => setF({ ...f, status: k as WoFilter['status'] })} />
        </div>
      )}
      {view === 'board' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(210px, 1fr))', gap: 12, overflowX: 'auto', paddingBottom: 8 }}>
          {WO_STATUS.map((s) => {
            const col = rows.filter((w) => w.status === s.key);
            return (
              <section key={s.key} aria-label={s.label} style={{ background: token.colorFillQuaternary, borderRadius: token.borderRadiusLG, padding: 12, minHeight: 160 }}>
                <h2 style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 600, display: 'flex', justifyContent: 'space-between' }}>
                  {s.label}
                  <span style={{ color: token.colorTextTertiary, fontWeight: 500, ...tabularNums }}>{col.length}</span>
                </h2>
                <div style={{ display: 'grid', gap: 8 }}>
                  {col.map((w) => <Card key={w.id} w={w} today={today} />)}
                  {!col.length && <div style={{ fontSize: 13, color: token.colorTextTertiary }}>Nenhuma ordem.</div>}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <Panel padded={false} style={{ overflow: 'hidden' }}>
          <Table<WorkOrder>
            size="middle"
            pagination={false}
            rowKey="id"
            dataSource={rows}
            scroll={{ x: 900 }}
            locale={{ emptyText: <EmptyState title="Nenhuma ordem encontrada" description="Mude os filtros ou crie ordens a partir das linhas de pedido." /> }}
            columns={[
              { title: 'Ordem', key: 'n', render: (_: unknown, w) => (<><Link to={workOrderPath(w.id)} style={{ fontWeight: 600 }}>{w.number}</Link><div style={{ fontSize: 12, color: token.colorTextTertiary }}>{w.product}</div></>) },
              { title: 'Status', key: 's', render: (_: unknown, w) => <span style={{ display: 'inline-flex', gap: 6 }}><WoPill status={w.status} />{isLate(w, today) && <Pill tone="danger">Atrasada</Pill>}</span> },
              { title: 'Pedido', key: 'o', render: (_: unknown, w) => (w.order_id ? (<><Link to={`/acompanhamento/${w.order_id}`}>{w.order_number}</Link><div style={{ fontSize: 12, color: token.colorTextTertiary }}>{w.customer}</div></>) : <span style={{ color: token.colorTextTertiary }}>Estoque</span>) },
              { title: 'Produzido', key: 'q', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, w) => `${formatQty(w.produced_qty)} de ${formatQty(w.qty)}` },
              { title: 'Início', key: 'a', render: (_: unknown, w) => dm(w.actual_start ?? w.planned_start) },
              { title: 'Entrega', key: 'e', render: (_: unknown, w) => dm(w.actual_end ?? w.planned_end) },
              { title: 'Custo por un.', key: 'c', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, w) => formatMinor(w.unit_cost_minor) },
            ]}
          />
        </Panel>
      )}
    </>
  );
}

function WaitingLines({ lines }: { lines: MakeLine[] }) {
  const { token } = theme.useToken();
  const { busy, run } = useRun();
  const create = (l: MakeLine) =>
    run(
      () =>
        action('production.create_for_line_v1', {
          title: `${l.product_name} · ${l.order_number}`,
          product: l.product_name,
          qty: Number(l.qty),
          due_date: l.promised_date,
          planned_start: todayIso(),
          planned_end: l.promised_date,
          sales_order_ref: l.order_number,
          sales_order_id: l.order_id,
          sales_order_line_id: l.line_id,
          customer: l.customer,
          client_ref: crypto.randomUUID(), // the unique open order per line guards against a double click
        }),
      `Ordem criada para ${l.order_number}`,
    );
  return (
    <Panel title={`Linhas aguardando ordem · ${lines.length}`} style={{ marginTop: 16 }} padded={false}>
      <Table<MakeLine>
        size="small"
        pagination={false}
        rowKey="line_id"
        dataSource={lines}
        scroll={{ x: 640 }}
        columns={[
          { title: 'Pedido', key: 'o', render: (_: unknown, l) => (<><Link to={`/acompanhamento/${l.order_id}`} style={{ fontWeight: 600 }}>{l.order_number}</Link><div style={{ fontSize: 12, color: token.colorTextTertiary }}>{l.customer}</div></>) },
          { title: 'Produto', dataIndex: 'product_name' },
          { title: 'Qtd.', key: 'q', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, l) => formatQty(Number(l.qty)) },
          { title: 'Prometido', key: 'p', render: (_: unknown, l) => dm(l.promised_date) },
          { title: '', key: 'a', align: 'right', render: (_: unknown, l) => <Button size="small" type="primary" disabled={busy} onClick={() => create(l)}>Criar ordem</Button> },
        ]}
      />
    </Panel>
  );
}

function Card({ w, today }: { w: WorkOrder; today: string }) {
  const { token } = theme.useToken();
  const late = isLate(w, today);
  const pct = w.qty > 0 ? Math.min(100, Math.round((w.produced_qty / w.qty) * 100)) : 0;
  return (
    <Link to={workOrderPath(w.id)} style={{ display: 'block', color: 'inherit', textDecoration: 'none' }} aria-label={`${w.number}, ${w.product}`}>
      <div style={{ background: token.colorBgContainer, border: `1px solid ${late ? token.colorErrorBorder : token.colorBorderSecondary}`, borderRadius: token.borderRadius, padding: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
          <strong style={{ color: token.colorPrimary, whiteSpace: 'nowrap' }}>{w.number}</strong>
          {late && <Pill tone="danger">Atrasada</Pill>}
        </div>
        <div style={{ margin: '4px 0 2px', fontWeight: 500 }}>{w.product}</div>
        <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{w.order_number ? `${w.order_number} · ${w.customer ?? ''}` : 'Reposição de estoque'}</div>
        <div role="img" aria-label={`${pct}% produzido`} style={{ height: 4, borderRadius: 4, background: token.colorFillSecondary, margin: '10px 0 6px', overflow: 'hidden' }}>
          <div style={{ width: `${pct}%`, height: '100%', background: w.status === 'done' ? token.colorSuccess : token.colorPrimary }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: token.colorTextSecondary, ...tabularNums }}>
          <span>{formatQty(w.produced_qty)} de {formatQty(w.qty)} un.</span>
          <span>{w.actual_end || w.planned_end ? `até ${dm(w.actual_end ?? w.planned_end)}` : 'sem prazo'}</span>
        </div>
      </div>
    </Link>
  );
}
