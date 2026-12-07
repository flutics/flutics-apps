import { useState } from 'react';
import { Alert, Button, Drawer, Form, InputNumber, Table, theme } from 'antd';
import { EditOutlined } from '@ant-design/icons';
import { toast } from '@flutics/sdk';
import { EmptyState, PageHeader, Panel, Pill, Sku, StatGrid, StatTile, tabular } from '../components/ui';
import { formatQty } from '../utils/labels';
import { DEMO_ITEMS, availableOf, isLow, type DemoItem } from '../demo/erp';

type Values = { min_qty: number; reorder_qty: number };

export function ReorderPage() {
  const { token } = theme.useToken();
  const [items, setItems] = useState(DEMO_ITEMS);
  const [editing, setEditing] = useState<DemoItem | null>(null);
  const [form] = Form.useForm<Values>();
  const min = Form.useWatch('min_qty', form);
  const low = items.filter(isLow);
  const wouldAlert = editing != null && isLow({ ...editing, min_qty: min ?? editing.min_qty });
  const gap = editing ? (min ?? editing.min_qty) - availableOf(editing) : 0;

  const open = (i: DemoItem) => { form.setFieldsValue({ min_qty: i.min_qty, reorder_qty: i.reorder_qty }); setEditing(i); };
  const save = async () => {
    const v = await form.validateFields();
    if (!editing) return;
    setItems((xs) => xs.map((i) => (i.id === editing.id ? { ...i, ...v } : i)));
    toast(isLow({ ...editing, ...v }) ? 'Item salvo. Alerta aberto' : 'Item salvo');
    setEditing(null);
  };

  return (
    <>
      <PageHeader eyebrow="Compras" title="Mínimos e alertas" />
      <StatGrid min={200}>
        <StatTile label="Abaixo do mínimo" value={low.length} tone={low.length ? 'danger' : undefined} />
        <StatTile label="Itens com mínimo" value={items.filter((i) => i.min_qty > 0).length} />
      </StatGrid>
      <div style={{ display: 'grid', gap: 20, gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', alignItems: 'start' }}>
        <Panel padded={false} style={{ overflow: 'hidden' }}>
          <Table<DemoItem>
            size="middle"
            pagination={false}
            dataSource={items}
            rowKey="id"
            scroll={{ x: 520 }}
            columns={[
              { title: 'Item', key: 'n', render: (_: unknown, r) => <><div>{r.name}</div><Sku>{r.sku}</Sku></> },
              { title: 'Disponível', key: 'a', align: 'right', onCell: () => ({ style: tabular }), render: (_: unknown, r) => formatQty(availableOf(r), r.uom) },
              { title: 'Mínimo', dataIndex: 'min_qty', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => formatQty(v, r.uom) },
              { title: 'Lote', dataIndex: 'reorder_qty', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => formatQty(v, r.uom) },
              { title: '', key: 'e', align: 'right', render: (_: unknown, r) => <Button size="small" icon={<EditOutlined />} onClick={() => open(r)} aria-label={`Editar ${r.name}`} /> },
            ]}
          />
        </Panel>
        <Panel padded={false}>
          {low.length === 0 ? (
            <EmptyState title="Nenhum alerta aberto" description="Itens abaixo do mínimo aparecem aqui." />
          ) : (
            low.map((i, n) => (
              <div key={i.id} style={{ padding: '14px 18px', borderTop: n ? `1px solid ${token.colorBorderSecondary}` : undefined, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
                <div>
                  <Pill tone="danger">Abaixo do mínimo</Pill>
                  <div style={{ fontWeight: 600, marginTop: 6 }}>{i.name}</div>
                  <Sku>{i.sku}</Sku>
                </div>
                <div style={{ textAlign: 'right', ...tabular }}>
                  <div>{formatQty(availableOf(i), i.uom)}</div>
                  <div style={{ fontSize: 12, color: token.colorTextTertiary }}>mín. {formatQty(i.min_qty, i.uom)}</div>
                </div>
              </div>
            ))
          )}
        </Panel>
      </div>
      <Drawer open={!!editing} onClose={() => setEditing(null)} title={editing?.name} width={440} destroyOnClose
        footer={<div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><Button onClick={() => setEditing(null)}>Cancelar</Button><Button type="primary" onClick={save}>Salvar item</Button></div>}>
        <Form form={form} layout="vertical" requiredMark={false}>
          <Form.Item name="min_qty" label="Estoque mínimo"><InputNumber min={0} style={{ width: '100%' }} addonAfter={editing?.uom} /></Form.Item>
          <Form.Item name="reorder_qty" label="Lote de recompra"><InputNumber min={0} style={{ width: '100%' }} addonAfter={editing?.uom} /></Form.Item>
        </Form>
        {editing && wouldAlert && (
          <Alert type="warning" showIcon message={`Disponível ${formatQty(availableOf(editing), editing.uom)}, faltam ${formatQty(gap, editing.uom)} para o mínimo`} />
        )}
      </Drawer>
    </>
  );
}
