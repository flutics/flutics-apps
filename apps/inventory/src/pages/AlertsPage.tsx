import { useState } from 'react';
import { Button, Card, Col, Row, Select, Space, Switch, Tabs, Timeline, Typography, theme } from 'antd';
import { Link, navigateApp, toast, useAction, useQuery } from '@flutics/sdk';
import { EmptyState } from '../components/EmptyState';
import { InventoryTable } from '../components/InventoryTable';
import { PageHeader } from '../components/PageHeader';
import { SeverityPill } from '../components/SeverityPill';
import { ALERT_EVENT_KIND, formatQty } from '../utils/labels';
import { tabularNums } from '../utils/money';

type AlertRow = {
  id: string;
  item_id: string;
  sku: string;
  item_name: string;
  severity: string;
  status: string;
  available_now: number;
  min_qty: number;
  trigger_count: number;
  draft_number: string | null;
  draft_line_id: string | null;
};

export function AlertsPage() {
  const { token } = theme.useToken();
  const [status, setStatus] = useState<string | undefined>('open');
  const [sort, setSort] = useState('severity');
  const kpis = useQuery<{ alerts_open: number }>('stock_kpis');
  const openCount = Number(kpis.rows[0]?.alerts_open ?? 0);
  const list = useQuery<AlertRow>('alerts_list', { status, sort });
  const events = useQuery<Record<string, unknown>>('alert_events_recent', { limit: 15 });
  const settings = useQuery<Record<string, unknown>>('get_settings');
  const saveSettings = useAction('save_settings');
  const ack = useAction('acknowledge_alert');
  const s = settings.rows[0];

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={16}>
        <Space direction="vertical" style={{ width: '100%' }}>
          <PageHeader title="Alertas de estoque" />
          <Tabs
            activeKey={status ?? 'open'}
            onChange={(k) => setStatus(k === 'all' ? undefined : k)}
            items={[
              { key: 'open', label: `Abertos · ${openCount}` },
              { key: 'acknowledged', label: 'Reconhecidos' },
              { key: 'resolved', label: 'Resolvidos' },
            ]}
          />
          <Select value={sort} onChange={setSort} style={{ width: 200 }} options={[
            { value: 'severity', label: 'Ordenar: gravidade' },
            { value: 'recent', label: 'Mais recentes' },
            { value: 'triggers', label: 'Mais disparos' },
          ]} />
          {list.rows.length === 0 && !list.loading ? (
            <EmptyState title="Nenhum alerta neste filtro" description="Alertas resolvidos ou reconhecidos aparecem nos outros separadores." />
          ) : (
          <InventoryTable
            rowKey="id"
            loading={list.loading}
            dataSource={list.rows}
            columns={[
              {
                title: 'Item',
                render: (_, r) => (
                  <Link to={`/item/${r.item_id}`}>
                    <div>{r.item_name}</div>
                    <Typography.Text type="secondary">{r.sku}</Typography.Text>
                  </Link>
                ),
              },
              { title: 'Situação', dataIndex: 'severity', render: (v: string) => <SeverityPill severity={v} /> },
              {
                title: 'Disp.',
                render: (_, r) => (
                  <span style={tabularNums}>
                    {formatQty(r.available_now)} · min. {formatQty(r.min_qty)}
                  </span>
                ),
              },
              { title: 'Disparos', dataIndex: 'trigger_count', align: 'right', render: (v) => <span style={tabularNums}>{v}×</span> },
              {
                title: 'Minuta',
                dataIndex: 'draft_number',
                render: (n: string | null) => (n ? <Link to="/minutas">{n}</Link> : <Typography.Text type="warning">Sem fornecedor</Typography.Text>),
              },
              {
                title: '',
                render: (_, r) =>
                  r.status === 'open' ? (
                    <Space>
                      <Button size="small" type="primary" loading={ack.loading} onClick={async () => { await ack.run({ alert_id: r.id }); toast('Alerta reconhecido'); }}>
                        Reconhecer
                      </Button>
                      {!r.draft_number && (
                        <Button size="small" onClick={() => navigateApp(`/item/${r.item_id}`)}>
                          Definir fornecedor
                        </Button>
                      )}
                    </Space>
                  ) : null,
              },
            ]}
          />
          )}
        </Space>
      </Col>
      <Col xs={24} lg={8}>
        <Card title="Regras de alerta" size="small" style={{ marginBottom: token.marginMD }}>
          <Space direction="vertical" style={{ width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Um alerta por item</span>
              <Switch checked disabled />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Criar minuta automática</span>
              <Switch
                checked={Boolean(s?.auto_draft_on_alert ?? true)}
                onChange={async (v) => {
                  await saveSettings.run({ singleton: 'main', auto_draft_on_alert: v });
                  toast('Configuração salva');
                }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Aprovação da minuta</span>
              <Switch checked={Boolean(s?.draft_approval_required ?? true)} disabled />
            </div>
          </Space>
        </Card>
        <Card title="Histórico" size="small">
          <Timeline
            items={events.rows.map((e) => ({
              children: (
                <div>
                  <Typography.Text>{ALERT_EVENT_KIND[String(e.kind)] ?? String(e.kind)}</Typography.Text>
                  <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                    {String(e.sku ?? '')}
                  </Typography.Text>
                </div>
              ),
            }))}
          />
        </Card>
      </Col>
    </Row>
  );
}