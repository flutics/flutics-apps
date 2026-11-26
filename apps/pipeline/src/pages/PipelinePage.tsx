import { Button, Segmented, Table, theme } from 'antd';
import { PlusOutlined, ProjectOutlined } from '@ant-design/icons';
import { navigateApp } from '@flutics/sdk';
import { EmptyState, PageHeader, Panel, StatGrid, StatTile, tabular, useBreakpoint } from '../flutics-ui';

// Open stages from sales.opportunities.stage; `lost` stays off the board.
const STAGES = [
  { key: 'lead', label: 'Lead' },
  { key: 'qualified', label: 'Qualificado' },
  { key: 'proposal', label: 'Proposta' },
  { key: 'negotiation', label: 'Negociação' },
  { key: 'won', label: 'Ganho' },
];

const KPIS = ['Pipeline aberto', 'Ponderado', 'Ganho no mês', 'Taxa de conversão (90 dias)', 'Propostas vencendo em 7 dias'];

const COLUMNS = [
  { title: 'Oportunidade', dataIndex: 'title' },
  { title: 'Empresa', dataIndex: 'account_name' },
  { title: 'Etapa', dataIndex: 'stage' },
  { title: 'Valor', dataIndex: 'value_minor', align: 'right' as const },
  { title: 'Fechamento previsto', dataIndex: 'expected_close' },
  { title: 'Responsável', dataIndex: 'owner_name' },
];

function Board({ mobile }: { mobile: boolean }) {
  const { token } = theme.useToken();
  return (
    <div
      style={{
        display: 'grid',
        gridAutoFlow: 'column',
        gridAutoColumns: mobile ? '82%' : 'minmax(200px, 1fr)',
        gap: 12,
        overflowX: 'auto',
        scrollSnapType: 'x mandatory',
        paddingBottom: 4,
      }}
    >
      {STAGES.map((s) => (
        <section
          key={s.key}
          aria-label={s.label}
          style={{
            scrollSnapAlign: 'start',
            padding: 12,
            borderRadius: 14,
            background: token.colorFillQuaternary,
            border: `1px solid ${token.colorBorderSecondary}`,
          }}
        >
          <header style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <span style={{ fontWeight: 600, fontSize: 14 }}>{s.label}</span>
            <span style={{ ...tabular, fontSize: 12, padding: '0 7px', borderRadius: 6, border: `1px solid ${token.colorBorder}`, color: token.colorTextSecondary }}>0</span>
            <span style={{ ...tabular, marginLeft: 'auto', fontSize: 12.5, color: token.colorTextSecondary }}>R$ 0</span>
          </header>
          <div
            style={{
              minHeight: mobile ? 120 : 280,
              borderRadius: 10,
              border: `1px dashed ${token.colorBorder}`,
              display: 'grid',
              placeItems: 'center',
              fontSize: 13,
              color: token.colorTextTertiary,
            }}
          >
            Sem oportunidades
          </div>
        </section>
      ))}
    </div>
  );
}

export function PipelinePage({ view }: { view: 'quadro' | 'lista' }) {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  // antd paints the empty cell in disabled text; restore normal text for the EmptyState.
  const empty = (
    <div style={{ color: token.colorText }}>
      <EmptyState icon={<ProjectOutlined />} title="Nenhuma oportunidade" description="Oportunidades criadas em Vendas ou a partir de conversas do Inbox aparecem aqui." />
    </div>
  );
  return (
    <>
      <PageHeader
        title="Pipeline"
        extra={
          <Button type="primary" icon={<PlusOutlined />}>
            Nova oportunidade
          </Button>
        }
      />
      <StatGrid min={170}>
        {KPIS.map((k) => (
          <StatTile key={k} label={k} value="—" />
        ))}
      </StatGrid>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 14 }}>
        <Segmented options={['Todas', 'Minhas']} />
        <Segmented
          style={{ marginLeft: 'auto' }}
          value={view}
          options={[
            { label: 'Quadro', value: 'quadro' },
            { label: 'Lista', value: 'lista' },
          ]}
          onChange={(v) => navigateApp(v === 'quadro' ? '/' : '/lista')}
        />
      </div>
      {view === 'quadro' ? (
        <Board mobile={mobile} />
      ) : (
        <Panel padded={false}>
          <Table rowKey="id" columns={COLUMNS} dataSource={[]} pagination={false} scroll={{ x: 760 }} locale={{ emptyText: empty }} />
        </Panel>
      )}
    </>
  );
}
