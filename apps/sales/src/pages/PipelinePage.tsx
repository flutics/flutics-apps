import { t } from '../i18n';
import { useMemo, useState } from 'react';
import { Badge, Button, Card, Col, Form, Input, Row, Select, Space, Table, Tag, Typography, theme } from 'antd';
import { DownloadOutlined, MessageOutlined, PlusOutlined, ProjectOutlined } from '@ant-design/icons';
import { action, navigateApp, useQuery } from '@flutics/sdk';
import { FormDrawer, currentLocale, localizedList, notifyChanged, useRefetchOnChange, useRun } from '../flutics-ui';
import { OpportunityForm } from '../components/crmForms';
import { exportCsv } from '../utils/exportCsv';
import { ListSegmentTabs } from '../components/ListSegmentTabs';
import { MetricStrip } from '../components/MetricStrip';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { EmptyState, PageHeader, Panel, queryFallback } from '../components/ui';
import { EntityAvatar } from '../components/EntityAvatar';
import type { SalesPipelineOppRow } from '../flutics-ui';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { PIPELINE_STAGE_LABEL, PIPELINE_STAGES, SOURCE_LABEL, formatDatePt, options } from '../utils/labels';

type OppRow = SalesPipelineOppRow;

const TZ = 'America/Sao_Paulo';
const monthKey = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: TZ }).slice(0, 7);

const BOARD_STAGES = ['lead', 'qualified', 'proposal', 'negotiation', 'won'] as const;
const VIEW_TABS = localizedList([
  { key: 'board', label: 'Board' },
  { key: 'list', label: 'List' },
]);

export function PipelinePage({ view }: { view: 'board' | 'list' }) {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const pipeline = useQuery<OppRow>('pipeline', {});
  const { run, busy } = useRun();
  useRefetchOnChange(pipeline);
  const [source, setSource] = useState<string>();
  const [editing, setEditing] = useState<{ record?: OppRow } | null>(null);
  const [losing, setLosing] = useState<OppRow | null>(null);
  const visible = source ? pipeline.rows.filter((r) => r.source === source) : pipeline.rows;

  const byStage = useMemo(() => {
    const map = new Map<string, OppRow[]>();
    for (const s of PIPELINE_STAGES) map.set(s, []);
    for (const row of visible) {
      const list = map.get(row.stage) ?? [];
      list.push(row);
      map.set(row.stage, list);
    }
    return map;
  }, [pipeline.rows, source]);

  const metrics = useMemo(() => {
    const active = pipeline.rows.filter((r) => !['won', 'lost'].includes(r.stage));
    const openValue = active.reduce((s, r) => s + Number(r.value_minor ?? 0), 0);
    const weighted = active.reduce((s, r) => s + (Number(r.value_minor ?? 0) * Number(r.probability ?? 0)) / 100, 0);
    const wonMonth = pipeline.rows
      .filter((r) => r.stage === 'won' && monthKey(new Date(r.stage_changed_at)) === monthKey(new Date()))
      .reduce((s, r) => s + Number(r.value_minor ?? 0), 0);
    const expiring = pipeline.rows.filter((r) => r.quote_expired && r.stage === 'proposal').length;
    const won = pipeline.rows.filter((r) => r.stage === 'won').length;
    const closed = pipeline.rows.filter((r) => ['won', 'lost'].includes(r.stage)).length;
    const conversion = closed ? Math.round((won / closed) * 100) : 0;
    return { openValue, weighted, wonMonth, expiring, conversion };
  }, [pipeline.rows]);

  const onMove = (row: OppRow, stage: string) => {
    if (stage === 'lost') setLosing(row);
    else void run('move_opportunity', { id: row.id, stage, lost_reason: null }, t('Updated step'), row.id);
  };
  const onExport = () =>
    exportCsv(
      'pipeline.csv',
      [t('Opportunity'), t('Company'), t('Stage'), t('Amount'), t('Probability'), t('Expected closure'), t('Assignee')],
      visible.map((r) => [r.title, r.account_name, PIPELINE_STAGE_LABEL[r.stage], Number(r.value_minor) / 100, r.probability, r.expected_close, r.owner_name]),
    );

  const fallback = queryFallback(pipeline, 'Pipeline');
  if (fallback) return fallback;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader
        title="Pipeline"
        subtitle={t('Opportunities by stage, weighted value and conversion for the month.')}
        extra={
          <>
            <Button icon={<DownloadOutlined />} onClick={onExport} disabled={!visible.length}>
              {t('Export CSV')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing({})}>
              {t('New opportunity')}
            </Button>
          </>
        }
      />

      <MetricStrip
        compact={mobile}
        items={[
          { label: t('Open pipeline'), value: formatMinor(metrics.openValue) },
          { label: t('Weighted'), value: formatMinor(Math.round(metrics.weighted)) },
          { label: t('Conversion rate'), value: `${metrics.conversion}%` },
          { label: t('Expired quotes'), value: metrics.expiring, emphasize: metrics.expiring ? 'warning' : 'default' },
          {
            label: t('Won in {{month}}', { month: new Date().toLocaleDateString(currentLocale(), { month: 'long', timeZone: TZ }) }),
            value: formatMinor(metrics.wonMonth),
            emphasize: 'success',
            fullWidth: true,
          },
        ]}
      />

      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <Select allowClear placeholder={t('Origin: all')} aria-label={t('Source')} style={{ minWidth: 160 }} value={source} onChange={setSource} options={options(SOURCE_LABEL)} />
        <ListSegmentTabs tabs={VIEW_TABS} active={view} onChange={(k) => navigateApp(k === 'list' ? '/pipeline/lista' : '/pipeline')} />
      </div>

      {!pipeline.rows.length ? (
        <Panel>
          <EmptyState icon={<ProjectOutlined />} title={t('No opportunity')} description={t('Create an opportunity to start the pipeline.')} action={{ label: t('New opportunity'), onClick: () => setEditing({}) }} />
        </Panel>
      ) : view === 'list' ? (
        <StageList byStage={byStage} onOpen={(record) => setEditing({ record })} />
      ) : (
      <div style={{ width: '100%', maxWidth: '100%', overflowX: 'auto', minWidth: 0 }}>
      <Row gutter={[12, 12]} wrap={false} style={{ width: 'max-content', minWidth: '100%' }}>
          {BOARD_STAGES.map((stage) => {
            const cards = byStage.get(stage) ?? [];
            const columnTotal = cards.reduce((s, c) => s + Number(c.value_minor ?? 0), 0);
            return (
              <Col key={stage} flex={mobile ? '0 0 min(248px, calc(100vw - 48px))' : '0 0 252px'}>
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
                        <Typography.Link strong style={{ lineHeight: 1.3, color: token.colorText }} onClick={() => setEditing({ record: o })}>
                          {o.title}
                        </Typography.Link>
                        {o.source === 'inbox' && <MessageOutlined aria-label={t('Came from Inbox')} />}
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
                              {t('Overdue')}
                            </Tag>
                          )}
                        </Typography.Text>
                      )}
                      {o.expected_close && (
                        <Typography.Text type="secondary" style={{ fontSize: 11, display: 'block' }}>
                          {t('Closing:')} {formatDatePt(o.expected_close)}
                        </Typography.Text>
                      )}
                      <div style={{ display: 'flex', alignItems: mobile ? 'stretch' : 'center', justifyContent: 'space-between', flexDirection: mobile ? 'column' : 'row', gap: mobile ? 8 : 0, marginTop: 10 }}>
                        {o.owner_name ? <span title={t('Owner: {{name}}', { name: o.owner_name })}><EntityAvatar label={o.owner_name} id={o.owner_name} size={26} /></span> : <span />}
                        <Select
                          size="small"
                          style={{ width: mobile ? '100%' : 130 }}
                          value={o.stage}
                          aria-label={t('Stage for {{title}}', { title: o.title })}
                          loading={busy === o.id}
                          disabled={!!busy}
                          onChange={(v) => onMove(o, v)}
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
      </div>
      )}
      <OpportunityForm open={!!editing} record={editing?.record} onClose={() => setEditing(null)} />
      <FormDrawer<{ lost_reason: string }>
        open={!!losing}
        title={losing ? t('Lost: {{title}}', { title: losing.title }) : ''}
        submitLabel={t('Mark as lost')}
        onClose={() => setLosing(null)}
        onSubmit={async ({ lost_reason }) => {
          await action('move_opportunity', { id: losing!.id, stage: 'lost', lost_reason });
          notifyChanged();
        }}
      >
        <Form.Item name="lost_reason" label={t('Reason for loss')} rules={[{ required: true, whitespace: true, message: t('State the reason') }]}>
          <Input.TextArea rows={3} maxLength={400} autoFocus />
        </Form.Item>
      </FormDrawer>
    </Space>
  );
}
const LIST_COLUMNS = [
  { title: t('Opportunity'), dataIndex: 'title', width: '30%', render: (v: string) => <Typography.Link>{v}</Typography.Link> },
  { title: t('Company'), dataIndex: 'account_name', render: (v: string | null) => v ?? '—' },
  {
    title: t('Amount'),
    dataIndex: 'value_minor',
    align: 'right' as const,
    render: (v: number, r: OppRow) => <span style={tabularNums}>{formatMinor(v, r.currency)}</span>,
  },
  {
    title: t('Quote'),
    dataIndex: 'quote_number',
    render: (v: string | null, r: OppRow) =>
      v ? (
        <>
          {v}
          {r.quote_expired && (
            <Tag bordered={false} color="error" style={{ marginLeft: 6 }}>
              {t('Overdue')}
            </Tag>
          )}
        </>
      ) : (
        '—'
      ),
  },
  { title: t('Expected closure'), dataIndex: 'expected_close', render: (v: string | null) => (v ? formatDatePt(v) : '—') },
  { title: t('Assignee'), dataIndex: 'owner_name', render: (v: string | null) => v ?? '—' },
];

/** List view grouped by stage (includes Perdido, which the board hides). */
function StageList({ byStage, onOpen }: { byStage: Map<string, OppRow[]>; onOpen: (row: OppRow) => void }) {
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
              onRow={(r) => ({ onClick: () => onOpen(r), style: { cursor: 'pointer' } })}
              dataSource={rows}
              pagination={false}
              scroll={{ x: 760 }}
              locale={{ emptyText: <div style={{ padding: '14px 0', color: token.colorTextSecondary, fontSize: 13 }}>{t('No opportunities at this stage.')}</div> }}
            />
          </Panel>
        );
      })}
    </Space>
  );
}
