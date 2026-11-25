import { useMemo, useState } from 'react';
import { Badge, Button, Card, Col, Row, Select, Space, Tag, Typography, theme } from 'antd';
import { DownloadOutlined, PlusOutlined } from '@ant-design/icons';
import { toast, useAction, useQuery } from '@flutics/sdk';
import { ListSegmentTabs } from '../components/ListSegmentTabs';
import { MetricStrip } from '../components/MetricStrip';
import { PageHeader } from '../components/PageHeader';
import { PageSkeleton } from '../components/PageSkeleton';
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
  awaiting_reply?: boolean;
};

const BOARD_STAGES = ['lead', 'qualified', 'proposal', 'negotiation', 'won'] as const;
const VIEW_TABS = [
  { key: 'board', label: 'Quadro' },
  { key: 'list', label: 'Lista' },
];

export function PipelinePage() {
  const { token } = theme.useToken();
  const [view, setView] = useState('board');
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
        <ListSegmentTabs tabs={VIEW_TABS} active={view} onChange={setView} />
      </div>

      {view === 'board' ? (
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
                      <Typography.Text strong style={{ display: 'block', lineHeight: 1.3 }}>
                        {o.title}
                      </Typography.Text>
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
                        <Tag bordered={false} style={{ marginTop: 6, background: '#FEE2E2', color: '#B91C1C' }}>
                          Sem resposta há 2 h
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
      ) : (
        <Typography.Paragraph type="secondary">Visualização em lista em breve.</Typography.Paragraph>
      )}
    </Space>
  );
}