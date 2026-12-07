import { Table, theme } from 'antd';
import { EmptyState, Field, PageHeader, Panel, Pill, StatGrid } from '../../components/ui';
import { formatMinor, tabularNums } from '../../utils/formatMoney';
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE, MAKE_POLICY_LABEL, formatDatePt, formatQty } from '../../utils/labels';
import { Link } from '@flutics/sdk';
import { DEMO_WORK_ORDERS } from '../production/demo';
import { workOrderForLine } from '../production/model';
import { WoPill, workOrderPath } from '../production/shared';
import { DEMO_ORDERS } from './demo';
import { MarginCell, pctText } from './OverviewPage';
import { STAGES, currentStage, lineResults, lineStages, orderMoney, orderProgress, stageDate, type LineResult } from './model';
import { Rail } from './Rail';

export function OverviewDetailPage({ orderId }: { orderId: string }) {
  const { token } = theme.useToken();
  const o = DEMO_ORDERS.find((x) => x.id === orderId);
  if (!o) return <EmptyState title="Pedido não encontrado" description="Ele pode ter sido removido." />;
  const m = orderMoney(o);
  const progress = orderProgress(o);
  const results = lineResults(o);
  const now = STAGES.find((s) => progress[s.key] < 1)?.key ?? null;

  return (
    <>
      <PageHeader
        back={{ to: '/acompanhamento', label: 'Acompanhamento' }}
        title={o.number}
        subtitle={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><Pill tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status] ?? o.status}</Pill>{o.customer}</span>}
      />
      <div style={{ display: 'grid', gap: 16 }}>
        <Panel title="Etapas">
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 16 }}>
            {STAGES.map((s) => {
              const date = stageDate(o, s.key);
              const done = progress[s.key] >= 1;
              const partial = !done && progress[s.key] > 0;
              return (
                <li key={s.key} aria-current={s.key === now ? 'step' : undefined}>
                  <div style={{ height: 6, borderRadius: 6, background: token.colorFillSecondary, overflow: 'hidden', marginBottom: 8 }}>
                    <div style={{ width: `${progress[s.key] * 100}%`, height: '100%', background: done && s.key === 'delivered' ? token.colorSuccess : token.colorPrimary }} />
                  </div>
                  <div style={{ fontWeight: s.key === now ? 600 : 500, color: done || partial || s.key === now ? token.colorText : token.colorTextTertiary }}>{s.label}</div>
                  <div style={{ fontSize: 12, color: token.colorTextSecondary, ...tabularNums }}>
                    {date ? formatDatePt(date) : partial ? `${Math.round(progress[s.key] * o.lines.length)} de ${o.lines.length} itens` : 'Pendente'}
                  </div>
                </li>
              );
            })}
          </ol>
        </Panel>

        <Panel>
          <StatGrid min={140}>
            <Field label="Receita">{formatMinor(m.revenue)}</Field>
            <Field label="Custo dos itens">{formatMinor(m.cogs)}</Field>
            <Field label="Entrega">{formatMinor(m.delivery)}</Field>
            <Field label="Impostos">{formatMinor(m.taxes)}</Field>
            <Field label="Lucro">{formatMinor(m.profit)}</Field>
            <Field label="Margem">{pctText(m.margin)}</Field>
          </StatGrid>
          {m.missingCost > 0 && <div style={{ fontSize: 12, color: token.colorWarning }}>{m.missingCost} {m.missingCost === 1 ? 'item sem custo cadastrado' : 'itens sem custo cadastrado'}: o lucro está superestimado.</div>}
        </Panel>

        <Panel title="Itens" padded={false} style={{ overflow: 'hidden' }}>
          <Table<LineResult>
            size="middle"
            pagination={false}
            rowKey={(r) => r.line.id}
            dataSource={results}
            scroll={{ x: 1000 }}
            columns={[
              { title: 'Item', key: 'i', render: (_: unknown, r) => (<><div style={{ fontWeight: 600 }}>{r.line.product_name}</div><div style={{ fontSize: 12, color: token.colorTextTertiary }}>{r.line.product_code} · {MAKE_POLICY_LABEL[r.line.make_policy]}</div></>) },
              { title: 'Andamento', key: 'r', width: 230, render: (_: unknown, r) => <Rail compact value={lineStages(r.line)} />, },
              { title: 'Etapa', key: 'cur', render: (_: unknown, r) => {
                const c = currentStage(r.line);
                const wo = workOrderForLine(DEMO_WORK_ORDERS, r.line.id);
                return (
                  <>
                    {c ? STAGES.find((s) => s.key === c)?.label : <Pill tone="success">Entregue</Pill>}
                    {wo && <div style={{ fontSize: 12, display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}><Link to={workOrderPath(wo.id)} style={{ whiteSpace: 'nowrap' }}>{wo.number}</Link><WoPill status={wo.status} /></div>}
                  </>
                );
              } },
              { title: 'Qtd.', key: 'q', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => formatQty(r.line.qty) },
              { title: 'Preço', key: 'p', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => formatMinor(r.line.unit_price_minor) },
              { title: 'Custo unit.', key: 'c', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => formatMinor(r.line.unit_cost_minor) },
              { title: 'Margem unit.', key: 'um', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => formatMinor(r.unitMargin) },
              { title: 'Total', key: 't', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => formatMinor(r.revenue) },
              { title: 'Lucro', key: 'pr', align: 'right', render: (_: unknown, r) => <MarginCell profit={r.profit} margin={r.margin} unknown={r.missingCost > 0} /> },
            ]}
          />
        </Panel>
      </div>
    </>
  );
}
