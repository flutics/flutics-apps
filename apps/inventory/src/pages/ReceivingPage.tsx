import { useEffect, useState } from 'react';
import { Alert, Button, Form, Input, InputNumber, Modal, Select, Space, Table } from 'antd';
import { useQuery } from '@flutics/sdk';
import { PageHeader, PageSkeleton, Panel, Pill, Sku, tabular } from '../components/ui';
import { useRefetchOnChange, useRun } from '../hooks/useRun';
import { formatQty } from '../utils/labels';

type Line = { id: string; item_id: string; po: string; sku: string; item: string; uom: string; ordered: number; received: number };

export function ReceivingPage() {
  const lines = useQuery<Record<string, unknown>>('receiving_lines');
  const settings = useQuery<{ receipt_tolerance_pct: number | string; default_location_id: string | null }>('get_settings');
  const locations = useQuery<{ id: string; name: string }>('locations_list');
  useRefetchOnChange(lines);
  const { run, busy } = useRun();
  const saved = Number(settings.rows[0]?.receipt_tolerance_pct ?? 5);
  const [tolerance, setTolerance] = useState(saved);
  useEffect(() => setTolerance(saved), [saved]);
  const [target, setTarget] = useState<Line | null>(null);
  const [qty, setQty] = useState<number | null>(null);
  const [locationId, setLocationId] = useState<string | undefined>();

  const rows: Line[] = lines.rows.map((r) => ({ ...(r as Line), ordered: Number(r.ordered), received: Number(r.received) }));
  const remaining = (l: Line) => Math.max(0, l.ordered - l.received);
  const max = (l: Line) => l.ordered * (1 + saved / 100);
  const over = target && qty ? Math.max(0, target.received + qty - target.ordered) : 0;
  const blocked = target && qty ? target.received + qty > max(target) + 1e-9 : false;

  if (lines.loading && !lines.data) return <PageSkeleton />;

  const openLine = (l: Line) => {
    setQty(remaining(l) || null);
    setLocationId(settings.rows[0]?.default_location_id ?? undefined);
    setTarget(l);
  };

  const confirm = async () => {
    if (!target || !qty || blocked || !locationId) return;
    const res = await run('receive_draft_line', { line_id: target.id, item_id: target.item_id, qty, location_id: locationId }, { success: over ? 'Recebimento registrado com excedente' : 'Recebimento registrado', flushAlerts: true, refetch: [lines] });
    if (!res) return;
    setTarget(null);
  };

  return (
    <>
      <PageHeader eyebrow="Compras" title="Recebimento" extra={
        <Form layout="inline">
          <Form.Item label="Tolerância de excedente">
            <Space.Compact>
              <InputNumber aria-label="Tolerância de excedente" min={0} max={100} value={tolerance} onChange={(v) => setTolerance(Number(v ?? 0))} style={{ width: 92 }} />
              <Input style={{ width: 38, pointerEvents: 'none', textAlign: 'center' }} disabled tabIndex={-1} value="%" />
            </Space.Compact>
          </Form.Item>
          <Button disabled={tolerance === saved || busy === 'save_settings'} onClick={() => run('save_settings', { receipt_tolerance_pct: tolerance }, { success: 'Tolerância salva', refetch: [settings] })}>Salvar</Button>
        </Form>
      } />
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        <Table<Line>
          size="middle"
          pagination={false}
          dataSource={rows}
          rowKey="id"
          scroll={{ x: 640 }}
          columns={[
            { title: 'Pedido', dataIndex: 'po' },
            { title: 'Item', key: 'n', render: (_: unknown, r) => <><div>{r.item}</div><Sku>{r.sku}</Sku></> },
            { title: 'Pedido', dataIndex: 'ordered', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => formatQty(v, r.uom) },
            { title: 'Recebido', dataIndex: 'received', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => <>{formatQty(v, r.uom)}{v > r.ordered && <> <Pill tone="warning">Excedente</Pill></>}</> },
            { title: '', key: 'a', align: 'right', render: (_: unknown, r) => <Button size="small" onClick={() => openLine(r)}>Receber</Button> },
          ]}
        />
      </Panel>
      <Modal
        open={!!target}
        title={target ? `Receber ${target.item}` : ''}
        okText={over ? 'Receber com excedente' : 'Receber'}
        cancelText="Cancelar"
        okButtonProps={{ disabled: !qty || blocked || !locationId }}
        confirmLoading={busy === 'receive_draft_line'}
        onOk={confirm}
        onCancel={() => setTarget(null)}
        destroyOnHidden
      >
        {target && (
          <Form layout="vertical" style={{ marginTop: 16 }}>
            <Form.Item label="Quantidade recebida" extra={`Pedido ${formatQty(target.ordered, target.uom)} · já recebido ${formatQty(target.received, target.uom)}`}>
              <Space.Compact block style={{ width: '100%' }}>
                <InputNumber min={0.0001} value={qty} onChange={(v) => setQty(v)} style={{ width: '100%' }} autoFocus />
                <Input style={{ width: 56, pointerEvents: 'none', textAlign: 'center' }} disabled tabIndex={-1} value={target.uom} />
              </Space.Compact>
            </Form.Item>
            <Form.Item label="Local de destino">
              <Select value={locationId} onChange={setLocationId} options={locations.rows.map((l) => ({ value: l.id, label: l.name }))} />
            </Form.Item>
            {blocked ? (
              <Alert type="error" showIcon message={`Acima da tolerância de ${saved}%`} description={`Máximo aceito: ${formatQty(Math.max(0, max(target) - target.received), target.uom)}`} />
            ) : over > 0 ? (
              <Alert type="warning" showIcon message={`${formatQty(over, target.uom)} acima do pedido`} description={`Dentro da tolerância de ${saved}%`} />
            ) : null}
          </Form>
        )}
      </Modal>
    </>
  );
}
