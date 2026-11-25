import { useEffect, useState } from 'react';
import { Button, Card, Col, InputNumber, List, Row, Space, Typography, theme } from 'antd';
import { InventoryTable } from '../components/InventoryTable';
import { DownloadOutlined, FilePdfOutlined, LockOutlined } from '@ant-design/icons';
import { Link, navigateApp, toast, useAction, useAppRoute, useQuery } from '@flutics/sdk';
import { DRAFT_STATUS } from '../utils/labels';
import { formatMinor, tabularNums } from '../utils/money';
import { saveCsv } from '../utils/csv';
import { savePdf } from '../utils/pdf';

export function DraftsPage() {
  const { token } = theme.useToken();
  const route = useAppRoute();
  const draftId = route.path.match(/^\/minutas\/([^/]+)/)?.[1];
  const list = useQuery<Record<string, unknown>>('drafts_list', { status: 'all' });
  const detail = useQuery<Record<string, unknown>>('draft_detail', { draft_id: draftId! }, { enabled: Boolean(draftId) });
  const lines = useQuery<Record<string, unknown>>('draft_lines', { draft_id: draftId! }, { enabled: Boolean(draftId) });
  const editLine = useAction('edit_draft_line');
  const approve = useAction('approve_purchase_draft');
  const send = useAction('send_purchase_draft');
  const cancel = useAction('cancel_purchase_draft');
  const receive = useAction('receive_draft_line');
  const flushAlertEmails = useAction('flush_stock_alert_emails');
  const locations = useQuery<{ id: string; name: string }>('locations_list');
  const [defaultLoc, setDefaultLoc] = useState<string | undefined>();

  useEffect(() => {
    if (locations.rows[0]) setDefaultLoc(locations.rows[0].id);
  }, [locations.rows]);

  const d = detail.rows[0];

  const exportFiles = async () => {
    const hdr = ['SKU', 'Item', 'Qtd', 'Preço unit.', 'Total'];
    const rows = lines.rows.map((l) => [
      String(l.sku),
      String(l.item_name),
      Number(l.qty),
      formatMinor(Number(l.unit_price_minor)),
      formatMinor(Number(l.line_total_minor)),
    ]);
    await saveCsv(`minuta-${d?.number ?? 'export'}.csv`, hdr, rows);
    await savePdf(
      `minuta-${d?.number ?? 'export'}.pdf`,
      `Minuta ${d?.number ?? ''}`,
      hdr,
      rows.map((r) => r.map(String)),
    );
    toast('Exportações geradas');
  };

  return (
    <Row gutter={16}>
      <Col xs={24} md={8}>
        <Typography.Title level={5}>Minutas</Typography.Title>
        <List
          dataSource={list.rows}
          loading={list.loading}
          renderItem={(item) => (
            <List.Item
              style={{ cursor: 'pointer', background: item.id === draftId ? token.colorFillAlter : undefined }}
              onClick={() => navigateApp(`/minutas/${item.id}`)}
            >
              <List.Item.Meta
                title={<Link to={`/minutas/${item.id}`}>{String(item.number)}</Link>}
                description={`${DRAFT_STATUS[String(item.status)] ?? item.status} · ${formatMinor(Number(item.total_minor))}`}
              />
            </List.Item>
          )}
        />
      </Col>
      <Col xs={24} md={16}>
        {!draftId && <Typography.Text type="secondary">Selecione uma minuta.</Typography.Text>}
        {draftId && d && (
          <Space direction="vertical" style={{ width: '100%' }}>
            <Card>
              <Typography.Title level={4}>{String(d.number)}</Typography.Title>
              <Typography.Text type="secondary">
                {String(d.supplier ?? 'Sem fornecedor')} · {DRAFT_STATUS[String(d.status)] ?? d.status}
              </Typography.Text>
              <div>
                <Typography.Text strong style={{ ...tabularNums, fontSize: 20 }}>
                  {formatMinor(Number(d.total_minor), String(d.currency ?? 'BRL'))}
                </Typography.Text>
              </div>
              <Space wrap style={{ marginTop: 12 }}>
                <Button icon={<DownloadOutlined />} onClick={exportFiles}>
                  CSV
                </Button>
                <Button icon={<FilePdfOutlined />} onClick={exportFiles}>
                  PDF
                </Button>
                <Button danger loading={cancel.loading} onClick={async () => { await cancel.run({ draft_id: draftId }); toast('Minuta cancelada'); }}>
                  Cancelar
                </Button>
                {d.status === 'draft' && (
                  <Button type="primary" loading={approve.loading} onClick={async () => { await approve.run({ draft_id: draftId }); toast('Minuta aprovada'); }}>
                    Aprovar
                  </Button>
                )}
                {d.status === 'approved' && (
                  <Button type="primary" loading={send.loading} onClick={async () => { await send.run({ draft_id: draftId }); toast('Minuta enviada'); }}>
                    Enviar ao fornecedor
                  </Button>
                )}
              </Space>
            </Card>
            <InventoryTable
              rowKey="id"
              dataSource={lines.rows}
              columns={[
                { title: 'Item', render: (_, r) => `${r.item_name} (${r.sku})` },
                {
                  title: 'Qtd',
                  dataIndex: 'qty',
                  render: (v, r: Record<string, unknown>) => (
                    <Space>
                      {r.qty_locked ? <LockOutlined /> : null}
                      <InputNumber
                        min={0.0001}
                        value={Number(v)}
                        disabled={Boolean(r.qty_locked)}
                        onChange={async (n) => {
                          if (n) {
                            await editLine.run({ line_id: r.id, qty: n });
                            toast('Quantidade atualizada');
                          }
                        }}
                      />
                    </Space>
                  ),
                },
                { title: 'Preço', dataIndex: 'unit_price_minor', align: 'right', render: (v) => <span style={tabularNums}>{formatMinor(Number(v))}</span> },
                { title: 'Total', dataIndex: 'line_total_minor', align: 'right', render: (v) => <span style={tabularNums}>{formatMinor(Number(v))}</span> },
                {
                  title: '',
                  render: (_, r) =>
                    ['sent', 'approved', 'partially_received'].includes(String(d.status)) ? (
                      <Button
                        size="small"
                        onClick={async () => {
                          if (!defaultLoc) return;
                          await receive.run({ line_id: r.id, item_id: r.item_id, qty: r.qty, location_id: defaultLoc });
                          while (true) {
                            try {
                              await flushAlertEmails.run({});
                            } catch {
                              break;
                            }
                          }
                          toast('Recebimento registrado');
                        }}
                      >
                        Receber
                      </Button>
                    ) : null,
                },
              ]}
            />
          </Space>
        )}
      </Col>
    </Row>
  );
}