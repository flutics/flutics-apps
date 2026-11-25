import { useMemo, useState } from 'react';
import { Button, Form, InputNumber, Select, Space, Table, Typography } from 'antd';
import { Link, useAction, useQuery, toast, navigateApp } from '@flutics/sdk';
import { PageHeader } from '../components/PageHeader';
import { splitInstallments } from '../domain/aging';
import { formatMinor, tabularNums } from '../utils/formatMoney';

type ClientOpt = { id: string; legal_name: string; trade_name: string | null };
type OrderLine = {
  sales_order_line_id: string;
  order_id: string;
  order_number: string;
  line_no: number;
  open_qty: number;
  unit_price_minor: number;
  line_total_minor: number;
  product_id: string | null;
  uom: string;
};

export function InvoiceFromOrderPage({ orderId }: { orderId: string }) {
  const clients = useQuery<ClientOpt>('clients_list', { limit: 100 });
  const lines = useQuery<OrderLine>('sales_order_lines_import', { limit: 100 });
  const orderLines = useMemo(() => lines.rows.filter((l) => l.order_id === orderId), [lines.rows, orderId]);
  const orderNumber = orderLines[0]?.order_number ?? '';
  const [clientId, setClientId] = useState<string>();
  const [parcelas, setParcelas] = useState(3);
  const [qtyByLine, setQtyByLine] = useState<Record<string, number>>({});
  const create = useAction('invoice_from_order');

  const totalMinor = useMemo(() => {
    return orderLines.reduce((s, l) => {
      const q = qtyByLine[l.sales_order_line_id] ?? l.open_qty;
      return s + Math.round(q * l.unit_price_minor);
    }, 0);
  }, [orderLines, qtyByLine]);

  const onSubmit = async () => {
    if (!clientId) {
      toast('Selecione o cliente');
      return;
    }
    const linePayload = orderLines
      .map((l) => {
        const qty = qtyByLine[l.sales_order_line_id] ?? l.open_qty;
        if (qty <= 0) return null;
        return {
          line_no: l.line_no,
          sales_order_line_id: l.sales_order_line_id,
          product_id: l.product_id,
          qty,
          uom: l.uom,
          unit_price_minor: l.unit_price_minor,
          line_total_minor: Math.round(qty * l.unit_price_minor),
        };
      })
      .filter(Boolean);
    const amounts = splitInstallments(BigInt(totalMinor), parcelas);
    const installments = amounts.map((amount_minor, i) => ({
      seq: i + 1,
      due_date: new Date(Date.now() + (i + 1) * 30 * 864e5).toISOString().slice(0, 10),
      amount_minor: Number(amount_minor),
    }));
    await create.run({
      client_id: clientId,
      order_id: orderId,
      order_number: orderNumber,
      lines: linePayload,
      installments,
    });
    toast('Fatura gerada');
    navigateApp('/faturas');
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader title={`Faturar pedido ${orderNumber || orderId}`} extra={<Link to="/importar">Voltar</Link>} />
      <Form layout="vertical" style={{ maxWidth: 480 }}>
        <Form.Item label="Cliente" required>
          <Select
            showSearch
            placeholder="Selecione"
            options={clients.rows.map((c) => ({
              value: c.id,
              label: c.trade_name ?? c.legal_name,
            }))}
            onChange={setClientId}
          />
        </Form.Item>
        <Form.Item label="Parcelas">
          <InputNumber min={1} max={12} value={parcelas} onChange={(v) => setParcelas(v ?? 3)} />
        </Form.Item>
      </Form>
      <Table<OrderLine>
        pagination={false}
        dataSource={orderLines}
        rowKey="sales_order_line_id"
        columns={[
          { title: 'Linha', dataIndex: 'line_no' },
          {
            title: 'Qtd a faturar',
            align: 'right',
            render: (_, r) => (
              <InputNumber
                min={0}
                max={r.open_qty}
                style={{ width: 100, ...tabularNums }}
                defaultValue={r.open_qty}
                onChange={(v) =>
                  setQtyByLine((prev) => ({ ...prev, [r.sales_order_line_id]: Number(v ?? 0) }))
                }
              />
            ),
          },
          {
            title: 'Unit.',
            dataIndex: 'unit_price_minor',
            align: 'right',
            onCell: () => ({ style: tabularNums }),
            render: (v: number) => formatMinor(v),
          },
        ]}
      />
      <Typography.Text strong style={tabularNums}>
        Total: {formatMinor(totalMinor)}
      </Typography.Text>
      <Button type="primary" loading={create.loading} onClick={onSubmit}>
        Gerar fatura
      </Button>
    </Space>
  );
}