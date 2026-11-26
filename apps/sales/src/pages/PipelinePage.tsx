import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { Badge, Button, Card, Col, Row, Select, Space, Table, Tag, Typography, theme } from 'antd';
import { DownloadOutlined, FacebookFilled, InstagramFilled, PlusOutlined, WhatsAppOutlined } from '@ant-design/icons';
import { navigateApp, toast, useAction, useQuery } from '@flutics/sdk';
import { ListSegmentTabs } from '../components/ListSegmentTabs';
import { MetricStrip } from '../components/MetricStrip';
import { PageHeader, PageSkeleton, Panel } from '../components/ui';
import { EntityAvatar } from '../components/EntityAvatar';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { PIPELINE_STAGE_LABEL, PIPELINE_STAGES, formatDatePt } from '../utils/labels';

type OppRow = {
  id: string;
  title: string;
  stage: string;
  value_minor: number;
  currency: string;
  account_name: string | null;
  contact_name: string | null;
  quote_number: string | null;
  quote_expired: boolean;
  expected_close: string | null;
  probability: number;
  source?: string | null;
  inbox_channel_kind?: 'instagram' | 'facebook' | 'whatsapp' | null;
  owner_name?: string | null;
  awaiting_reply?: boolean;
};

const CHANNEL_ICON: Record<string, ReactNode> = {
  instagram: <InstagramFilled aria-label="Instagram" style={{ color: '#E1306C' }} />,
  facebook: <FacebookFilled aria-label="Facebook" style={{ color: '#1877F2' }} />,
  whatsapp: <WhatsAppOutlined aria-label="WhatsApp" style={{ color: '#25D366' }} />,
};

const BOARD_STAGES = ['lead', 'qualified', 'proposal', 'negotiation', 'won'] as const;
const VIEW_TABS = [
  { key: 'board', label: 'Quadro' },
  { key: 'list', label: 'Lista' },
];

export function PipelinePage({ view }: { view: 'board' | 'list' }) {
  const { token } = theme.useToken();
  const pipeline = useQuery<OppRow>('pipeline', {});
  const move = useAction('move_opportunity');

  const byStage = useMemo(() => {
    const map = new Map<string, OppRow[]>();
    for (const s of PIPELINE_STAGES) map.set(s, []);
    for (const row of pipeline.rows) {
      const list = map.get(row.stage) ?? [];
      list.push(row);
      map.set(row.stage, list);
    }
    return map;
  }, [pipeline.rows]);

  const metrics = useMemo(() => {
    const active = pipeline.rows.filter((r) => !['won', 'lost'].includes(r.stage));
    const openValue = active.reduce((s, r) => s + Number(r.value_minor ?? 0), 0);
    const weighted = active.reduce((s, r) => s + (Number(r.value_minor ?? 0) * Number(r.probability ?? 0)) / 100, 0);
    const wonMonth = pipeline.rows
      .filter((r) => r.stage === 'won')
      .reduce((s, r) => s + Number(r.value_minor ?? 0), 0);
    const expiring = pipeline.rows.filter((r) => r.quote_expired && r.stage === 'proposal').length;
    const won = pipeline.rows.filter((r) => r.stage === 'won').length;
    const closed = pipeline.rows.filter((r) => ['won', 'lost'].includes(r.stage)).length;
    const conversion = closed ? Math.round((won / closed) * 100) : 0;
    return { openValue, weighted, wonMonth, expiring, conversion };
  }, [pipeline.rows]);

  const onMove = async (id: string, stage: string) => {
    await move.run({ id, stage });
    toast('Estágio atualizado');
    pipeline.refetch();
  };

  if (pipeline.loading && !pipeline.rows.length) return <PageSkeleton />;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader
        title="Pipeline"
        extra={
          <>
            <Button icon={<DownloadOutlined />}>Exportar</Button>
            <Button type="primary" icon={<PlusOutlined />}>
              Nova oportunidade
            </Button>
          </>
        }
      />

      <MetricStrip
        items={[
          { label: 'Pipeline aberto', value: formatMinor(metrics.openValue) },
          { label: 'Ponderado', value: formatMinor(Math.round(metrics.weighted)) },
          { label: 'Ganho em novembro', value: formatMinor(metrics.wonMonth), emphasize: 'success' },
          { label: 'Taxa de conversão (90 dias)', value: `${metrics.conversion}%` },
          { label: 'Propostas vencendo em 7 dias', value: metrics.expiring, emphasize: metrics.expiring ? 'warning' : 'default' },
        ]}
      />

      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <Select allowClear placeholder="Origem: todas" style={{ minWidth: 160 }} options={[{ value: 'web', label: 'Web' }, { value: 'referral', label: 'Indicação' }]} />
        <ListSegmentTabs tabs={VIEW_TABS} active={view} onChange={(k) => navigateApp(k === 'list' ? '/pipeline/lista' : '/pipeline')} />
      </div>

      {view === 'list' ? (
        <StageList byStage={byStage} />
      ) : (
      <Row gutter={[12, 12]} style={{ overflowX: 'auto', flexWrap: 'nowrap' }}>
          {BOARD_STAGES.map((stage) => {
            const cards = byStage.get(stage) ?? [];
            const columnTotal = cards.reduce((s, c) => s + Number(c.value_minor ?? 0), 0);
            return (
              <Col key={stage} flex="0 0 252px">
                <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
                  {PIPELINE_STAGE_LABEL[stage]}
                  <Badge count={cards.length} style={{ marginLeft: 8 }} showZero color={stage === 'won' ? token.colorSuccess : token.colorPrimary} />
                </Typography.Text>
                <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 12, fontSize: 12 }}>
                  <span style={tabularNums}>{formatMinor(columnTotal)}</span>
                </Typography.Text>
                <Space direction="vertical" size="small" style={{ width: '100%' }}>
                  {cards.map((o) => (
                    <Card
                      key={o.id}
                      size="small"
                      styles={{ body: { padding: 12 } }}
                      style={{ borderColor: token.colorBorderSecondary, boxShadow: token.boxShadow }}
                    >
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <Typography.Text strong style={{ lineHeight: 1.3 }}>
                          {o.title}
                        </Typography.Text>
                        {o.source === 'inbox' && o.inbox_channel_kind && CHANNEL_ICON[o.inbox_channel_kind]}
                      </div>
                      <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 4 }}>
                        {o.account_name ?? '—'}
                      </Typography.Text>
                      <Typography.Text style={{ ...tabularNums, display: 'block', marginTop: 6, fontWeight: 600 }}>
                        {formatMinor(o.value_minor, o.currency)}
                      </Typography.Text>
                      {o.quote_number && (
                        <Typography.Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 6 }}>
                          {o.quote_number}
                          {o.quote_expired && (
                            <Tag bordered={false} color="error" style={{ marginLeft: 6, fontSize: 11 }}>
                              Vencido
                            </Tag>
                          )}
                        </Typography.Text>
                      )}
                      {o.expected_close && (
                        <Typography.Text type="secondary" style={{ fontSize: 11, display: 'block' }}>
                          Fechamento: {formatDatePt(o.expected_close)}
                        </Typography.Text>
                      )}
                      {o.awaiting_reply && (
                        <Tag bordered={false} color="error" style={{ marginTop: 6 }}>
                          Aguardando resposta
                        </Tag>
                      )}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
                        {o.contact_name ? <EntityAvatar label={o.contact_name} id={o.contact_name} size={26} /> : <span />}
                        <Select
                          size="small"
                          style={{ width: 130 }}
                          value={o.stage}
                          loading={move.loading}
                          onChange={(v) => onMove(o.id, v)}
                          options={PIPELINE_STAGES.map((s) => ({ value: s, label: PIPELINE_STAGE_LABEL[s] }))}
                        />
                      </div>
                    </Card>
                  ))}
                </Space>
              </Col>
            );
          })}
        </Row>
      )}
    </Space>
  );
}
const LIST_COLUMNS = [
  { title: 'Oportunidade', dataIndex: 'title', width: '30%' },
  { title: 'Empresa', dataIndex: 'account_name', render: (v: string | null) => v ?? '—' },
  {
    title: 'Valor',
    dataIndex: 'value_minor',
    align: 'right' as const,
    render: (v: number, r: OppRow) => <span style={tabularNums}>{formatMinor(v, r.currency)}</span>,
  },
  {
    title: 'Orçamento',
    dataIndex: 'quote_number',
    render: (v: string | null, r: OppRow) =>
      v ? (
        <>
          {v}
          {r.quote_expired && (
            <Tag bordered={false} color="error" style={{ marginLeft: 6 }}>
              Vencido
            </Tag>
          )}
        </>
      ) : (
        '—'
      ),
  },
  { title: 'Fechamento previsto', dataIndex: 'expected_close', render: (v: string | null) => (v ? formatDatePt(v) : '—') },
  { title: 'Responsável', dataIndex: 'owner_name', render: (v: string | null) => v ?? '—' },
];

/** List view grouped by stage (includes Perdido, which the board hides). */
function StageList({ byStage }: { byStage: Map<string, OppRow[]> }) {
  const { token } = theme.useToken();
  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {PIPELINE_STAGES.map((stage) => {
        const rows = byStage.get(stage) ?? [];
        const total = rows.reduce((s, r) => s + Number(r.value_minor ?? 0), 0);
        return (
          <Panel
            key={stage}
            padded={false}
            style={{ overflow: 'hidden' }}
            title={
              <span>
                {PIPELINE_STAGE_LABEL[stage]}
                <span style={{ marginLeft: 8, fontWeight: 500, color: token.colorTextTertiary }}>{rows.length}</span>
              </span>
            }
            extra={<span style={{ ...tabularNums, fontSize: 13, color: token.colorTextSecondary }}>{formatMinor(total)}</span>}
          >
            <Table
              size="small"
              rowKey="id"
              columns={LIST_COLUMNS}
              dataSource={rows}
              pagination={false}
              scroll={{ x: 760 }}
              locale={{ emptyText: <div style={{ padding: '14px 0', color: token.colorTextSecondary, fontSize: 13 }}>Nenhuma oportunidade nesta etapa.</div> }}
            />
          </Panel>
        );
      })}
    </Space>
  );
}
