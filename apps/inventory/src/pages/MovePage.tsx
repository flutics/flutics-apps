import { useState } from 'react';
import { Button, Card, Form, Input, InputNumber, Select, Space } from 'antd';
import { InventoryTable } from '../components/InventoryTable';
import { PageHeader } from '../components/PageHeader';
import { toast, useAction, useQuery } from '@flutics/sdk';
import { MOVEMENT_KIND, formatQty } from '../utils/labels';
import { tabularNums } from '../utils/money';

const KINDS = Object.entries(MOVEMENT_KIND).map(([value, label]) => ({ value, label }));

export function MovePage() {
  const [sku, setSku] = useState('');
  const locations = useQuery<{ id: string; name: string }>('locations_list');
  const recent = useQuery<Record<string, unknown>>('movements_recent', { limit: 20 });
  const post = useAction('post_movement');
  const flushAlertEmails = useAction('flush_stock_alert_emails');
  const items = useQuery<{ id: string; sku: string; name: string }>('stock_list', { q: sku || undefined, limit: 5 });
  const itemId = items.rows.find((i) => i.sku.toLowerCase() === sku.toLowerCase())?.id ?? items.rows[0]?.id;

  const onFinish = async (values: Record<string, unknown>) => {
    if (!itemId) {
      toast('Informe um SKU válido', 'error');
      return;
    }
    await post.run({
      kind: values.kind,
      item_id: itemId,
      from_location_id: values.from_location_id,
      to_location_id: values.to_location_id,
      qty: values.qty,
      reason: values.reason,
    });
    while (true) {
      try {
        await flushAlertEmails.run({});
      } catch {
        break;
      }
    }
    toast('Movimentação registrada');
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%', maxWidth: 520 }}>
      <PageHeader title="Movimentar" />
      <Card>
        <Form layout="vertical" onFinish={onFinish}>
          <Form.Item label="SKU / leitor">
            <Input size="large" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="Escanear ou digitar SKU" autoFocus />
          </Form.Item>
          <Form.Item name="kind" label="Tipo" rules={[{ required: true }]} initialValue="receipt">
            <Select options={KINDS} />
          </Form.Item>
          <Form.Item name="from_location_id" label="Local de saída">
            <Select allowClear options={locations.rows.map((l) => ({ value: l.id, label: l.name }))} />
          </Form.Item>
          <Form.Item name="to_location_id" label="Local de entrada">
            <Select allowClear options={locations.rows.map((l) => ({ value: l.id, label: l.name }))} />
          </Form.Item>
          <Form.Item name="qty" label="Quantidade" rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} min={0.0001} />
          </Form.Item>
          <Form.Item name="reason" label="Motivo">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={post.loading} block size="large">
            Registrar
          </Button>
        </Form>
      </Card>
      <Card title="Movimentações recentes" size="small">
        <InventoryTable
          size="small"
          rowKey="id"
          pagination={false}
          dataSource={recent.rows}
          columns={[
            { title: 'Nº', dataIndex: 'number' },
            { title: 'SKU', dataIndex: 'sku' },
            { title: 'Tipo', dataIndex: 'kind', render: (k: string) => MOVEMENT_KIND[k] ?? k },
            { title: 'Qtd', dataIndex: 'qty', align: 'right', render: (v) => <span style={tabularNums}>{formatQty(Number(v))}</span> },
          ]}
        />
      </Card>
    </Space>
  );
}