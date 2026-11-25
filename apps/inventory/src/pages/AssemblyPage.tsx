import { Button, Card, Form, InputNumber, Select, Space } from 'antd';
import { InventoryTable } from '../components/InventoryTable';
import { PageHeader } from '../components/PageHeader';
import { toast, useAction, useQuery } from '@flutics/sdk';
import { formatQty } from '../utils/labels';
import { tabularNums } from '../utils/money';

export function AssemblyPage() {
  const queue = useQuery<Record<string, unknown>>('assembly_queue');
  const locations = useQuery<{ id: string; name: string }>('locations_list');
  const post = useAction('post_movement');
  const flushAlertEmails = useAction('flush_stock_alert_emails');

  const postMovement = async (args: Record<string, unknown>) => {
    await post.run({ ...args, client_ref: crypto.randomUUID() });
    while (true) {
      try {
        await flushAlertEmails.run({});
      } catch {
        break;
      }
    }
  };

  const onConsume = async (values: Record<string, unknown>) => {
    await postMovement({
      kind: 'assembly_consume',
      item_id: values.item_id,
      from_location_id: values.location_id,
      qty: values.qty,
      sales_order_line_id: values.sales_order_line_id,
      reason: 'Consumo na montagem',
    });
    toast('Componentes consumidos');
    await queue.refetch();
  };

  const onOutput = async (values: Record<string, unknown>) => {
    await postMovement({
      kind: 'assembly_output',
      item_id: values.output_item_id,
      to_location_id: values.location_id,
      qty: values.qty,
      sales_order_line_id: values.sales_order_line_id,
      reason: 'Saída de montagem',
    });
    toast('Produto acabado registrado');
    await queue.refetch();
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader title="Montagem" />
      <Card title="Fila de montagem" size="small">
        <InventoryTable
          rowKey="sales_order_line_id"
          dataSource={queue.rows}
          columns={[
            { title: 'Pedido', dataIndex: 'order_number' },
            { title: 'SKU', dataIndex: 'sku' },
            { title: 'Item', dataIndex: 'name' },
            { title: 'Reservado', dataIndex: 'reserved_qty', align: 'right', render: (v) => <span style={tabularNums}>{formatQty(Number(v))}</span> },
            { title: '% reserva', dataIndex: 'reserved_pct', align: 'right', render: (v) => <span style={tabularNums}>{Number(v).toFixed(0)}%</span> },
          ]}
        />
      </Card>
      <Card title="Consumir componentes">
        <Form layout="vertical" onFinish={onConsume}>
          <Form.Item name="sales_order_line_id" label="Linha do pedido" rules={[{ required: true }]}>
            <Select options={queue.rows.map((r) => ({ value: r.sales_order_line_id, label: `${r.order_number} · ${r.sku}` }))} />
          </Form.Item>
          <Form.Item name="item_id" label="Componente" rules={[{ required: true }]}>
            <Select options={queue.rows.map((r) => ({ value: r.item_id, label: r.sku as string }))} />
          </Form.Item>
          <Form.Item name="location_id" label="Local" rules={[{ required: true }]}>
            <Select options={locations.rows.map((l) => ({ value: l.id, label: l.name }))} />
          </Form.Item>
          <Form.Item name="qty" label="Quantidade" rules={[{ required: true }]}>
            <InputNumber min={0.0001} style={{ width: '100%' }} />
          </Form.Item>
          <Button type="primary" htmlType="submit">
            Consumir
          </Button>
        </Form>
      </Card>
      <Card title="Registrar acabado">
        <Form layout="vertical" onFinish={onOutput}>
          <Form.Item name="sales_order_line_id" label="Linha do pedido" rules={[{ required: true }]}>
            <Select options={queue.rows.map((r) => ({ value: r.sales_order_line_id, label: `${r.order_number} · ${r.sku}` }))} />
          </Form.Item>
          <Form.Item name="output_item_id" label="Produto acabado" rules={[{ required: true }]}>
            <Select options={queue.rows.map((r) => ({ value: r.item_id, label: r.name as string }))} />
          </Form.Item>
          <Form.Item name="location_id" label="Local destino" rules={[{ required: true }]}>
            <Select options={locations.rows.map((l) => ({ value: l.id, label: l.name }))} />
          </Form.Item>
          <Form.Item name="qty" label="Quantidade" rules={[{ required: true }]}>
            <InputNumber min={0.0001} style={{ width: '100%' }} />
          </Form.Item>
          <Button type="primary" htmlType="submit">
            Registrar saída
          </Button>
        </Form>
      </Card>
    </Space>
  );
}