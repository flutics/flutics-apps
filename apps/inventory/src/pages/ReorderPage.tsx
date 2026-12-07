import { useState } from 'react';
import { Alert, Button, Drawer, Form, InputNumber, Table, theme } from 'antd';
import { EditOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import { EmptyState, PageHeader, PageSkeleton, Panel, Pill, Sku, StatGrid, StatTile, tabular } from '../components/ui';
import { useRefetchOnChange, useRun } from '../hooks/useRun';
import { formatQty } from '../utils/labels';

type Item = { id: string; sku: string; name: string; uom: string; available: number; min_qty: number; reorder_qty: number };
type Alert_ = { id: string; sku: string; item_name: string; status: string; available_now: number; min_qty: number };
type Values = { min_qty: number; reorder_qty: number };
const num = (v: unknown) => Number(v ?? 0);

export function ReorderPage() {
  const { token } = theme.useToken();
  const list = useQuery<Record<string, unknown>>('stock_list', { filter: 'all', limit: 200 });
  const alerts = useQuery<Record<string, unknown>>('alerts_list');
  useRefetchOnChange(list);
  useRefetchOnChange(alerts);
  const { run, busy } = useRun();
  const [editing, setEditing] = useState<Item | null>(null);
  const [form] = Form.useForm<Values>();
  const min = Form.useWatch('min_qty', form);

  if (list.loading && !list.data) return <PageSkeleton />;

  const items: Item[] = list.rows.map((r) => ({ id: String(r.id), sku: String(r.sku), name: String(r.name), uom: String(r.uom), available: num(r.available), min_qty: num(r.min_qty), reorder_qty: num(r.reorder_qty) }));
  const open: Alert_[] = alerts.rows.filter((a) => a.status !== 'resolved').map((a) => ({ id: String(a.id), sku: String(a.sku), item_name: String(a.item_name), status: String(a.status), available_now: num(a.available_now), min_qty: num(a.min_qty) }));
  const newMin = min ?? editing?.min_qty ?? 0;
  const wouldAlert = editing != null && newMin > 0 && editing.available < newMin;
  const gap = editing ? newMin - editing.available : 0;

  const openEdit = (i: Item) => { form.setFieldsValue({ min_qty: i.min_qty, reorder_qty: i.reorder_qty }); setEditing(i); };
  const save = async () => {
    const v = await form.validateFields();
    if (!editing) return;
    const res = await run('save_item', { sku: editing.sku, name: editing.name, min_qty: v.min_qty ?? 0, reorder_qty: v.reorder_qty ?? 0 }, { success: 'Item salvo', refetch: [list, alerts] });
    if (res) setEditing(null);
  };

  return (
    <>
      <PageHeader eyebrow="Compras" title="Mínimos e alertas" />
      <StatGrid min={200}>
        <StatTile label="Alertas abertos" value={open.length} tone={open.length ? 'danger' : undefined} />
        <StatTile label="Itens com mínimo" value={items.filter((i) => i.min_qty > 0).length} />
      </StatGrid>
      <div style={{ display: 'grid', gap: 20, gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', alignItems: 'start' }}>
        <Panel padded={false} style={{ overflow: 'hidden' }}>
          <Table<Item>
            size="middle"
            pagination={false}
            dataSource={items}
            rowKey="id"
            scroll={{ x: 520 }}
            columns={[
              { title: 'Item', key: 'n', render: (_: unknown, r) => <><div>{r.name}</div><Sku>{r.sku}</Sku></> },
              { title: 'Disponível', dataIndex: 'available', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => formatQty(v, r.uom) },
              { title: 'Mínimo', dataIndex: 'min_qty', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => formatQty(v, r.uom) },
              { title: 'Lote', dataIndex: 'reorder_qty', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => formatQty(v, r.uom) },
              { title: '', key: 'e', align: 'right', render: (_: unknown, r) => <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} aria-label={`Editar ${r.name}`} /> },
            ]}
          />
        </Panel>
        <Panel padded={false}>
          {open.length === 0 ? (
            <EmptyState title="Nenhum alerta aberto" description="Itens abaixo do mínimo aparecem aqui." />
          ) : (
            open.map((a, n) => {
              const uom = items.find((i) => i.sku === a.sku)?.uom ?? 'un';
              return (
                <div key={a.id} style={{ padding: '14px 18px', borderTop: n ? `1px solid ${token.colorBorderSecondary}` : undefined, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
                  <div>
                    <Pill tone="danger">Abaixo do mínimo</Pill>
                    <div style={{ fontWeight: 600, marginTop: 6 }}>{a.item_name}</div>
                    <Sku>{a.sku}</Sku>
                  </div>
                  <div style={{ textAlign: 'right', ...tabular }}>
                    <div>{formatQty(a.available_now, uom)}</div>
                    <div style={{ fontSize: 12, color: token.colorTextTertiary }}>mín. {formatQty(a.min_qty, uom)}</div>
                  </div>
                </div>
              );
            })
          )}
        </Panel>
      </div>
      <Drawer open={!!editing} onClose={() => setEditing(null)} title={editing?.name} width={440} destroyOnClose
        footer={<div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><Button onClick={() => setEditing(null)}>Cancelar</Button><Button type="primary" loading={busy === 'save_item'} onClick={save}>Salvar item</Button></div>}>
        <Form form={form} layout="vertical" requiredMark={false}>
          <Form.Item name="min_qty" label="Estoque mínimo"><InputNumber min={0} style={{ width: '100%' }} addonAfter={editing?.uom} /></Form.Item>
          <Form.Item name="reorder_qty" label="Lote de recompra"><InputNumber min={0} style={{ width: '100%' }} addonAfter={editing?.uom} /></Form.Item>
        </Form>
        {editing && wouldAlert && (
          <Alert type="warning" showIcon message={`Disponível ${formatQty(editing.available, editing.uom)}, faltam ${formatQty(gap, editing.uom)} para o mínimo`} />
        )}
      </Drawer>
    </>
  );
}
