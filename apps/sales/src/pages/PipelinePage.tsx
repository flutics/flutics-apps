import { useMemo } from 'react';
import { Badge, Card, Col, Row, Select, Space, Typography, theme } from 'antd';
import { toast, useAction, useQuery } from '@flutics/sdk';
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
};

const ACTIVE_STAGES = PIPELINE_STAGES.filter((s) => s !== 'won' && s !== 'lost');

export function PipelinePage() {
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

  const totalValue = pipeline.rows
    .filter((r) => !['won', 'lost'].includes(r.stage))
    .reduce((s, r) => s + Number(r.value_minor ?? 0), 0);

  const onMove = async (id: string, stage: string) => {
    await move.run({ id, stage });
    toast('Estágio atualizado');
    pipeline.refetch();
  };

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          Pipeline
        </Typography.Title>
        <Typography.Text type="secondary">
          Valor em aberto: <span style={tabularNums}>{formatMinor(totalValue)}</span>
        </Typography.Text>
      </div>

      <Row gutter={[token.marginSM, token.marginSM]} style={{ overflowX: 'auto', flexWrap: 'nowrap' }}>
        {ACTIVE_STAGES.map((stage) => {
          const cards = byStage.get(stage) ?? [];
          return (
            <Col key={stage} flex="0 0 240px">
              <Typography.Text strong style={{ display: 'block', marginBottom: token.marginXS }}>
                {PIPELINE_STAGE_LABEL[stage]}
                <Badge count={cards.length} style={{ marginLeft: 8 }} showZero color={token.colorPrimary} />
              </Typography.Text>
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                {cards.map((o) => (
                  <Card key={o.id} size="small" hoverable>
                    <Typography.Text strong style={{ display: 'block' }}>
                      {o.title}
                    </Typography.Text>
                    <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                      {o.account_name ?? '—'}
                    </Typography.Text>
                    <Typography.Text style={{ ...tabularNums, display: 'block', marginTop: 4 }}>
                      {formatMinor(o.value_minor, o.currency)}
                    </Typography.Text>
                    {o.quote_number && (
                      <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                        {o.quote_number}
                        {o.quote_expired && (
                          <Badge status="error" text="Orçamento expirado" style={{ marginLeft: 4 }} />
                        )}
                      </Typography.Text>
                    )}
                    {o.expected_close && (
                      <Typography.Text type="secondary" style={{ fontSize: 11, display: 'block' }}>
                        Fechamento: {formatDatePt(o.expected_close)}
                      </Typography.Text>
                    )}
                    <Select
                      size="small"
                      style={{ width: '100%', marginTop: 8 }}
                      value={o.stage}
                      loading={move.loading}
                      onChange={(v) => onMove(o.id, v)}
                      options={PIPELINE_STAGES.map((s) => ({ value: s, label: PIPELINE_STAGE_LABEL[s] }))}
                    />
                  </Card>
                ))}
              </Space>
            </Col>
          );
        })}
      </Row>
    </Space>
  );
}