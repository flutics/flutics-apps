import { useMemo, useRef, useState } from 'react';
import { Button, DatePicker, Form, InputNumber, Select, Table } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { action, navigateApp, useQuery } from '@flutics/sdk';
import { queryFallback, useRun } from '../flutics-ui';
import { SchedulePreview, useClientOptions } from '../components/forms';
import { EmptyState, PageHeader, Panel, tabular } from '../components/ui';
import { lineTotalMinor, netUnitMinor, schedule } from '../domain/aging';
import { formatMinor } from '../utils/formatMoney';

type OrderLine = { sales_order_line_id: string; order_id: string; order_number: string; line_no: number; order_qty: number; open_qty: number; unit_price_minor: number; line_total_minor: number; product_id: string | null; product_code: string | null; uom: string };

export function InvoiceFromOrderPage({ orderId }: { orderId: string }) {
  // shortcut: reads the first 200 open Sales lines; add an order_id filter past that.
  const lines = useQuery<OrderLine>('sales_order_lines_import', { limit: 200 });
  const clients = useClientOptions(true);
  const orderLines = useMemo(
    () => lines.rows.filter((l) => l.order_id === orderId && Number(l.open_qty) > 0).map((l) => ({ ...l, unit_price_minor: netUnitMinor(l) })),
    [lines.rows, orderId],
  );
  const orderNumber = orderLines[0]?.order_number ?? '';
  const [clientId, setClientId] = useState<string>();
  const [count, setCount] = useState(1);
  const [first, setFirst] = useState<Dayjs>(() => dayjs().add(30, 'day'));
  const [qtyByLine, setQtyByLine] = useState<Record<string, number>>({});
  const clientRef = useRef(crypto.randomUUID());
  const { runTask, busy } = useRun();

  const qtyOf = (l: OrderLine) => qtyByLine[l.sales_order_line_id] ?? Number(l.open_qty);
  const total = orderLines.reduce((s, l) => s + lineTotalMinor(qtyOf(l), Number(l.unit_price_minor)), 0);
  const plan = total > 0 ? schedule(total, count, first.format('YYYY-MM-DD')) : [];

  const submit = () =>
    runTask(
      'invoice',
      async () => {
        await action('invoice_from_order', {
          client_id: clientId,
          order_id: orderId,
          order_number: orderNumber,
          client_ref: clientRef.current,
          installments: plan,
          lines: orderLines
            .filter((l) => qtyOf(l) > 0)
            .map((l) => ({
              line_no: l.line_no,
              sales_order_line_id: l.sales_order_line_id,
              product_id: l.product_id,
              product_code: l.product_code,
              description: `Pedido ${orderNumber}, item ${l.line_no}`,
              qty: qtyOf(l),
              uom: l.uom,
              unit_price_minor: Number(l.unit_price_minor),
            })),
        });
        navigateApp('/faturas');
      },
      'Fatura emitida',
    );

  const fallback = queryFallback(lines, 'Faturar pedido');
  if (fallback) return fallback;
  if (!orderLines.length) return <EmptyState title="Pedido sem saldo a faturar" description="Todos os itens já foram faturados ou o pedido não existe." action={{ label: 'Voltar', onClick: () => navigateApp('/importar') }} />;

  return (
    <>
      <PageHeader back={{ to: '/importar', label: 'Importar de Vendas' }} title={`Faturar ${orderNumber}`} />
      <div style={{ display: 'grid', gap: 16 }}>
        <Panel padded={false} style={{ overflow: 'hidden' }}>
          <Table<OrderLine>
            rowKey="sales_order_line_id"
            pagination={false}
            dataSource={orderLines}
            scroll={{ x: 520 }}
            columns={[
              { title: 'Item', dataIndex: 'line_no', width: 64 },
              { title: 'Saldo', dataIndex: 'open_qty', align: 'right', render: (v) => <span style={tabular}>{Number(v).toLocaleString('pt-BR')}</span> },
              {
                title: 'Faturar agora',
                key: 'qty',
                align: 'right',
                render: (_, r) => (
                  <InputNumber
                    aria-label={`Quantidade do item ${r.line_no}`}
                    min={0}
                    max={Number(r.open_qty)}
                    decimalSeparator=","
                    style={{ width: 120 }}
                    value={qtyOf(r)}
                    onChange={(v) => setQtyByLine((prev) => ({ ...prev, [r.sales_order_line_id]: Number(v ?? 0) }))}
                  />
                ),
              },
              { title: 'Unitário', dataIndex: 'unit_price_minor', align: 'right', render: (v: number) => <span style={tabular}>{formatMinor(v)}</span> },
              { title: 'Total', key: 'total', align: 'right', render: (_, r) => <b style={tabular}>{formatMinor(lineTotalMinor(qtyOf(r), Number(r.unit_price_minor)))}</b> },
            ]}
          />
        </Panel>
        <Panel>
          <Form layout="vertical" onFinish={submit} style={{ maxWidth: 480 }}>
            <Form.Item label="Cliente" required extra={!clients.loading && !clients.rows.length ? 'Importe ou cadastre o cliente antes de faturar.' : undefined}>
              <Select aria-label="Cliente" showSearch optionFilterProp="label" placeholder="Selecione" loading={clients.loading} options={clients.options} value={clientId} onChange={setClientId} />
            </Form.Item>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Form.Item label="Parcelas">
                <InputNumber aria-label="Parcelas" min={1} max={36} precision={0} value={count} onChange={(v) => setCount(v ?? 1)} style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item label="Primeiro vencimento">
                <DatePicker aria-label="Primeiro vencimento" format="DD/MM/YYYY" allowClear={false} value={first} onChange={(v) => v && setFirst(v)} style={{ width: '100%' }} />
              </Form.Item>
            </div>
            <SchedulePreview total={total} plan={plan} />
            <Button type="primary" htmlType="submit" loading={busy === 'invoice'} disabled={!clientId || total <= 0} style={{ marginTop: 16 }}>
              Emitir fatura
            </Button>
          </Form>
        </Panel>
      </div>
    </>
  );
}
