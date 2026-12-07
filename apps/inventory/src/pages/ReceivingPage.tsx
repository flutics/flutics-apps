import { useState } from 'react';
import { Alert, Button, Form, InputNumber, Modal, Table } from 'antd';
import { toast } from '@flutics/sdk';
import { PageHeader, Panel, Pill, Sku, tabular } from '../components/ui';
import { formatQty } from '../utils/labels';
import { DEMO_LINES, type DemoLine } from '../demo/erp';

export function ReceivingPage() {
  const [lines, setLines] = useState(DEMO_LINES);
  const [tolerance, setTolerance] = useState(5);
  const [target, setTarget] = useState<DemoLine | null>(null);
  const [qty, setQty] = useState<number | null>(null);

  const remaining = (l: DemoLine) => Math.max(0, l.ordered - l.received);
  const max = (l: DemoLine) => Math.floor(l.ordered * (1 + tolerance / 100));
  const over = target && qty ? Math.max(0, target.received + qty - target.ordered) : 0;
  const blocked = target && qty ? target.received + qty > max(target) : false;

  const confirm = () => {
    if (!target || !qty || blocked) return;
    setLines((ls) => ls.map((l) => (l.id === target.id ? { ...l, received: l.received + qty } : l)));
    toast(over ? 'Recebimento registrado com excedente' : 'Recebimento registrado');
    setTarget(null);
  };

  return (
    <>
      <PageHeader eyebrow="Compras" title="Recebimento" extra={
        <Form layout="inline"><Form.Item label="Tolerância de excedente"><InputNumber aria-label="Tolerância de excedente" min={0} max={50} value={tolerance} onChange={(v) => setTolerance(Number(v ?? 0))} addonAfter="%" style={{ width: 130 }} /></Form.Item></Form>
      } />
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        <Table<DemoLine>
          size="middle"
          pagination={false}
          dataSource={lines}
          rowKey="id"
          scroll={{ x: 640 }}
          columns={[
            { title: 'Pedido', dataIndex: 'po' },
            { title: 'Item', key: 'n', render: (_: unknown, r) => <><div>{r.item}</div><Sku>{r.sku}</Sku></> },
            { title: 'Pedido', dataIndex: 'ordered', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => formatQty(v, r.uom) },
            { title: 'Recebido', dataIndex: 'received', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => <>{formatQty(v, r.uom)}{v > r.ordered && <> <Pill tone="warning">Excedente</Pill></>}</> },
            { title: '', key: 'a', align: 'right', render: (_: unknown, r) => <Button size="small" onClick={() => { setQty(remaining(r) || null); setTarget(r); }}>Receber</Button> },
          ]}
        />
      </Panel>
      <Modal
        open={!!target}
        title={target ? `Receber ${target.item}` : ''}
        okText={over ? 'Receber com excedente' : 'Receber'}
        cancelText="Cancelar"
        okButtonProps={{ disabled: !qty || blocked }}
        onOk={confirm}
        onCancel={() => setTarget(null)}
        destroyOnClose
      >
        {target && (
          <Form layout="vertical" style={{ marginTop: 16 }}>
            <Form.Item label="Quantidade recebida" extra={`Pedido ${formatQty(target.ordered, target.uom)} · já recebido ${formatQty(target.received, target.uom)}`}>
              <InputNumber min={1} value={qty} onChange={(v) => setQty(v)} style={{ width: '100%' }} addonAfter={target.uom} autoFocus />
            </Form.Item>
            {blocked ? (
              <Alert type="error" showIcon message={`Acima da tolerância de ${tolerance}%`} description={`Máximo aceito: ${formatQty(max(target) - target.received, target.uom)}`} />
            ) : over > 0 ? (
              <Alert type="warning" showIcon message={`${formatQty(over, target.uom)} acima do pedido`} description={`Dentro da tolerância de ${tolerance}%`} />
            ) : null}
          </Form>
        )}
      </Modal>
    </>
  );
}
