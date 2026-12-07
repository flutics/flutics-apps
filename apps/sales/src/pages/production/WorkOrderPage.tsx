import { Table, theme } from 'antd';
import { Link } from '@flutics/sdk';
import { EmptyState, Field, PageHeader, Panel, Pill, StatGrid } from '../../components/ui';
import { formatMinor, tabularNums } from '../../utils/formatMoney';
import { formatDatePt, formatQty } from '../../utils/labels';
import { DEMO_ORDERS } from '../overview/demo';
import { DEMO_WORK_ORDERS, TODAY } from './demo';
import { WO_STATUS, costOf, delayDays, isLate, type LaborEntry, type MachineEntry, type MaterialLine, type WoStatus } from './model';
import { WoPill } from './shared';

const num = { align: 'right' as const, onCell: () => ({ style: tabularNums }) };
const dash = (d: string | null) => (d ? formatDatePt(d) : '—');

export function WorkOrderPage({ id }: { id: string }) {
  const { token } = theme.useToken();
  const w = DEMO_WORK_ORDERS.find((x) => x.id === id);
  if (!w) return <EmptyState title="Ordem não encontrada" description="Ela pode ter sido removida." />;
  const c = costOf(w);
  const line = DEMO_ORDERS.find((o) => o.id === w.order_id)?.lines.find((l) => l.id === w.order_line_id);
  const unitMargin = line && c.perUnit != null ? line.unit_price_minor * (1 - line.discount_bp / 10000) - c.perUnit : null;
  const late = isLate(w, TODAY);
  const delay = delayDays(w, TODAY);
  const dates: Record<WoStatus, string | null> = { planned: w.created_at, released: w.released_at, in_production: w.actual_start, qc: w.qc_at, done: w.actual_end };
  const now = w.status;
  const split = [
    { label: 'Materiais', v: c.materials, color: token.colorPrimary },
    { label: 'Mão de obra', v: c.labor, color: token.colorTextTertiary },
    { label: 'Máquinas e indiretos', v: c.machine, color: token.colorWarning },
  ];

  return (
    <>
      <PageHeader
        back={{ to: '/producao', label: 'Ordens de produção' }}
        title={w.number}
        subtitle={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><WoPill status={w.status} />{late && <Pill tone="danger">Atrasada {delay} {delay === 1 ? 'dia' : 'dias'}</Pill>}{w.product_name} · {formatQty(w.qty)} un.</span>}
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
        </Panel>

        <Panel title="Custos">
          <StatGrid min={150}>
            <Field label="Custo até agora">{formatMinor(c.total)}</Field>
            <Field label="Custo por unidade">{formatMinor(c.perUnit)}</Field>
            <Field label="Produzido">{formatQty(w.produced_qty)} de {formatQty(w.qty)} un.</Field>
            <Field label="Materiais reservados">{formatMinor(c.reservedValue)}</Field>
            {line && <Field label="Preço de venda por un.">{formatMinor(Math.round(line.unit_price_minor * (1 - line.discount_bp / 10000)))}</Field>}
            {line && <Field label="Margem por un. (antes de entrega e impostos)">{formatMinor(unitMargin == null ? null : Math.round(unitMargin))}</Field>}
          </StatGrid>
          {c.total > 0 && (
            <div style={{ marginTop: 16 }}>
              <div role="img" aria-label={split.map((s) => `${s.label}: ${Math.round((s.v / c.total) * 100)}%`).join(', ')} style={{ display: 'flex', height: 10, borderRadius: 10, overflow: 'hidden', gap: 2 }}>
                {split.map((s) => <div key={s.label} style={{ flex: s.v, background: s.color }} />)}
              </div>
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 8, fontSize: 12, color: token.colorTextSecondary, ...tabularNums }}>
                {split.map((s) => <span key={s.label} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><span style={{ width: 10, height: 10, borderRadius: 2, background: s.color }} />{s.label} {formatMinor(s.v)} · {Math.round((s.v / c.total) * 100)}%</span>)}
              </div>
            </div>
          )}
          {w.order_id && (
            <div style={{ marginTop: 16, fontSize: 13 }}>
              Item do pedido <Link to={`/acompanhamento/${w.order_id}`}>{w.order_number}</Link> · {w.customer}. Quando esta ordem for concluída, o item passa da etapa Em produção para Aguardando entrega no acompanhamento.
            </div>
          )}
          {!w.order_id && <div style={{ marginTop: 16, fontSize: 13, color: token.colorTextSecondary }}>Reposição de estoque, sem pedido de venda.</div>}
        </Panel>

        <Panel title="Materiais" padded={false} style={{ overflow: 'hidden' }}>
          <Table<MaterialLine>
            size="middle"
            pagination={false}
            rowKey="id"
            dataSource={w.materials}
            scroll={{ x: 720 }}
            columns={[
              { title: 'Item', key: 'i', render: (_: unknown, m) => (<><div style={{ fontWeight: 600 }}>{m.item_name}</div><div style={{ fontSize: 12, color: token.colorTextTertiary }}>{m.item_code}</div></>) },
              { title: 'Reservado', key: 'r', ...num, render: (_: unknown, m) => formatQty(m.reserved_qty, m.uom) },
              { title: 'Consumido', key: 'c', ...num, render: (_: unknown, m) => formatQty(m.consumed_qty, m.uom) },
              { title: 'Custo unit.', key: 'u', ...num, render: (_: unknown, m) => formatMinor(m.unit_cost_minor) },
              { title: 'Custo consumido', key: 't', ...num, render: (_: unknown, m) => formatMinor(Math.round(m.consumed_qty * m.unit_cost_minor)) },
            ]}
            summary={() => <SummaryRow cols={4} label="Materiais" value={formatMinor(c.materials)} />}
          />
        </Panel>

        <Panel title="Mão de obra" padded={false} style={{ overflow: 'hidden' }}>
          <Table<LaborEntry>
            size="middle"
            pagination={false}
            rowKey="id"
            dataSource={w.labor}
            scroll={{ x: 720 }}
            locale={{ emptyText: <EmptyState title="Sem horas lançadas" description="As horas aparecem quando a produção começa." /> }}
            columns={[
              { title: 'Pessoa', dataIndex: 'person' },
              { title: 'Etapa', dataIndex: 'step' },
              { title: 'Data', key: 'd', render: (_: unknown, l) => dash(l.work_date) },
              { title: 'Horas', key: 'h', ...num, render: (_: unknown, l) => formatQty(l.hours) },
              { title: 'Valor por hora', key: 'r', ...num, render: (_: unknown, l) => formatMinor(l.rate_minor) },
              { title: 'Custo', key: 't', ...num, render: (_: unknown, l) => formatMinor(Math.round(l.hours * l.rate_minor)) },
            ]}
            summary={w.labor.length ? () => <SummaryRow cols={5} label="Mão de obra" value={formatMinor(c.labor)} /> : undefined}
          />
        </Panel>

        <Panel title="Máquinas e custos indiretos" padded={false} style={{ overflow: 'hidden' }}>
          <Table<MachineEntry>
            size="middle"
            pagination={false}
            rowKey="id"
            dataSource={w.machine}
            scroll={{ x: 640 }}
            locale={{ emptyText: <EmptyState title="Sem tempo de máquina" description="O tempo de máquina e os indiretos entram junto com as horas de produção." /> }}
            columns={[
              { title: 'Recurso', dataIndex: 'resource' },
              { title: 'Tipo', key: 'k', render: (_: unknown, m) => (m.kind === 'machine' ? 'Máquina' : 'Indireto') },
              { title: 'Horas', key: 'h', ...num, render: (_: unknown, m) => formatQty(m.hours) },
              { title: 'Valor por hora', key: 'r', ...num, render: (_: unknown, m) => formatMinor(m.rate_minor) },
              { title: 'Custo', key: 't', ...num, render: (_: unknown, m) => formatMinor(Math.round(m.hours * m.rate_minor)) },
            ]}
            summary={w.machine.length ? () => <SummaryRow cols={4} label="Máquinas e indiretos" value={formatMinor(c.machine)} /> : undefined}
          />
        </Panel>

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
              { title: 'Diferença', key: 'd', render: (_: unknown, r) => { if (!r.real) return '—'; const d = Math.round((Date.parse(r.real) - Date.parse(r.plan)) / 86_400_000); return d === 0 ? 'No prazo' : d > 0 ? `${d} d depois` : `${-d} d antes`; } },
            ]}
          />
        </Panel>
      </div>
    </>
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
