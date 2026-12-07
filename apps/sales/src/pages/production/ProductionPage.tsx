import { useMemo, useState } from 'react';
import { Checkbox, Input, Segmented, Select, Table, theme } from 'antd';
import { Link } from '@flutics/sdk';
import { MetricStrip } from '../../components/MetricStrip';
import { ListSegmentTabs } from '../../components/ListSegmentTabs';
import { EmptyState, PageHeader, Panel, Pill } from '../../components/ui';
import { formatMinor, tabularNums } from '../../utils/formatMoney';
import { formatQty } from '../../utils/labels';
import { DEMO_WORK_ORDERS, TODAY } from './demo';
import { WO_STATUS, costOf, filterWorkOrders, isLate, type WoFilter, type WorkOrder } from './model';
import { WoPill, dm, workOrderPath } from './shared';

const products = [...new Map(DEMO_WORK_ORDERS.map((w) => [w.product_code, w.product_name])).entries()];

export function ProductionPage() {
  const { token } = theme.useToken();
  const [view, setView] = useState<'board' | 'list'>('board');
  const [f, setF] = useState<WoFilter>({ status: 'all', q: '', product: '', lateOnly: false });
  const all = DEMO_WORK_ORDERS;
  // The board always shows every status column; the status tabs only narrow the list.
  const rows = useMemo(() => filterWorkOrders(all, { ...f, status: view === 'board' ? 'all' : f.status }, TODAY), [all, f, view]);
  const open = all.filter((w) => w.status !== 'done');
  const late = open.filter((w) => isLate(w, TODAY));
  const tabs = [{ key: 'all', label: `Todas · ${all.length}` }, ...WO_STATUS.map((s) => ({ key: s.key, label: `${s.label} · ${all.filter((w) => w.status === s.key).length}` }))];

  return (
    <>
      <PageHeader title="Ordens de produção" subtitle="O que está sendo fabricado, para qual pedido e quanto está custando." />
      <MetricStrip
        items={[
          { label: 'Ordens abertas', value: String(open.length) },
          { label: 'Em produção', value: String(all.filter((w) => w.status === 'in_production').length) },
          { label: 'Atrasadas', value: String(late.length), emphasize: late.length ? 'danger' : 'default' },
          { label: 'Peças a fabricar', value: formatQty(open.reduce((s, w) => s + w.qty - w.produced_qty, 0)) },
        ]}
      />
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', margin: '16px 0' }}>
        <Input.Search allowClear aria-label="Buscar ordem" placeholder="Ordem, pedido ou cliente" style={{ width: 260, maxWidth: '100%' }} value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <Select aria-label="Produto" allowClear placeholder="Todos os produtos" style={{ minWidth: 220 }} value={f.product || undefined} onChange={(v) => setF({ ...f, product: v ?? '' })} options={products.map(([value, label]) => ({ value, label }))} />
        <Checkbox checked={f.lateOnly} onChange={(e) => setF({ ...f, lateOnly: e.target.checked })}>Só atrasadas</Checkbox>
        <Segmented style={{ marginLeft: 'auto' }} aria-label="Visualização" value={view} onChange={(v) => setView(v as 'board' | 'list')} options={[{ value: 'board', label: 'Quadro' }, { value: 'list', label: 'Lista' }]} />
      </div>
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
                  {col.map((w) => <Card key={w.id} w={w} />)}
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
            locale={{ emptyText: <EmptyState title="Nenhuma ordem encontrada" description="Mude os filtros para ver outras ordens." /> }}
            columns={[
              { title: 'Ordem', key: 'n', render: (_: unknown, w) => (<><Link to={workOrderPath(w.id)} style={{ fontWeight: 600 }}>{w.number}</Link><div style={{ fontSize: 12, color: token.colorTextTertiary }}>{w.product_name}</div></>) },
              { title: 'Status', key: 's', render: (_: unknown, w) => <span style={{ display: 'inline-flex', gap: 6 }}><WoPill status={w.status} />{isLate(w, TODAY) && <Pill tone="danger">Atrasada</Pill>}</span> },
              { title: 'Pedido', key: 'o', render: (_: unknown, w) => (w.order_id ? (<><Link to={`/acompanhamento/${w.order_id}`}>{w.order_number}</Link><div style={{ fontSize: 12, color: token.colorTextTertiary }}>{w.customer}</div></>) : <span style={{ color: token.colorTextTertiary }}>Estoque</span>) },
              { title: 'Produzido', key: 'q', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, w) => `${formatQty(w.produced_qty)} de ${formatQty(w.qty)}` },
              { title: 'Início', key: 'a', render: (_: unknown, w) => dm(w.actual_start ?? w.planned_start) },
              { title: 'Entrega', key: 'e', render: (_: unknown, w) => dm(w.actual_end ?? w.planned_end) },
              { title: 'Custo por un.', key: 'c', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, w) => formatMinor(costOf(w).perUnit) },
            ]}
          />
        </Panel>
      )}
    </>
  );
}

function Card({ w }: { w: WorkOrder }) {
  const { token } = theme.useToken();
  const late = isLate(w, TODAY);
  const pct = Math.round((w.produced_qty / w.qty) * 100);
  return (
    <Link to={workOrderPath(w.id)} style={{ display: 'block', color: 'inherit', textDecoration: 'none' }} aria-label={`${w.number}, ${w.product_name}`}>
      <div style={{ background: token.colorBgContainer, border: `1px solid ${late ? token.colorErrorBorder : token.colorBorderSecondary}`, borderRadius: token.borderRadius, padding: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
          <strong style={{ color: token.colorPrimary, whiteSpace: 'nowrap' }}>{w.number}</strong>
          {late && <Pill tone="danger">Atrasada</Pill>}
        </div>
        <div style={{ margin: '4px 0 2px', fontWeight: 500 }}>{w.product_name}</div>
        <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{w.order_number ? `${w.order_number} · ${w.customer}` : 'Reposição de estoque'}</div>
        <div role="img" aria-label={`${pct}% produzido`} style={{ height: 4, borderRadius: 4, background: token.colorFillSecondary, margin: '10px 0 6px', overflow: 'hidden' }}>
          <div style={{ width: `${pct}%`, height: '100%', background: w.status === 'done' ? token.colorSuccess : token.colorPrimary }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: token.colorTextSecondary, ...tabularNums }}>
          <span>{formatQty(w.produced_qty)} de {formatQty(w.qty)} un.</span>
          <span>até {dm(w.actual_end ?? w.planned_end)}</span>
        </div>
      </div>
    </Link>
  );
}
