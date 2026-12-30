import { t } from '../i18n';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Alert, Button, Form, InputNumber, Modal, Select, Table } from 'antd';
import { useQuery } from '@flutics/sdk';
import { FirstLocation } from '../components/FirstLocation';
import { LotSelect } from '../components/LotSelect';
import { PageHeader, Panel, Pill, Sku, queryFallback, tabular } from '../components/ui';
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
  const [lotId, setLotId] = useState<string | undefined>();
  const qtyRef = useRef<ComponentRef<typeof InputNumber>>(null);

  const rows: Line[] = lines.rows.map((r) => ({ ...(r as Line), ordered: Number(r.ordered), received: Number(r.received) }));
  const remaining = (l: Line) => Math.max(0, l.ordered - l.received);
  const max = (l: Line) => l.ordered * (1 + saved / 100);
  const over = target && qty ? Math.max(0, target.received + qty - target.ordered) : 0;
  const blocked = target && qty ? target.received + qty > max(target) + 1e-9 : false;

  const fallback = queryFallback(lines, t('Receiving'));
  if (fallback) return fallback;
  const locFallback = queryFallback(locations, t('Receiving'));
  if (locFallback) return locFallback;

  const openLine = (l: Line) => {
    setQty(remaining(l) || null);
    setLocationId(settings.rows[0]?.default_location_id ?? undefined);
    setLotId(undefined);
    setTarget(l);
  };

  const confirm = async () => {
    if (!target || !qty || blocked || !locationId) return;
    const payload: Record<string, unknown> = { line_id: target.id, item_id: target.item_id, qty, location_id: locationId };
    if (lotId) payload.lot_id = lotId;
    const res = await run(
      'receive_draft_line',
      payload,
      { success: over ? t('Receipt registered with surplus') : t('Registered receipt'), flushAlerts: true, refetch: [lines] },
    );
    if (!res) return;
    setTarget(null);
  };

  if (!locations.rows.length) {
    return (
      <>
        <PageHeader eyebrow={t('Purchasing')} title={t('Receiving')} />
        <FirstLocation locations={locations} />
      </>
    );
  }

  return (
    <>
      <PageHeader eyebrow={t('Purchasing')} title={t('Receiving')} extra={
        <Form layout="inline">
          <Form.Item label={t('Surplus Tolerance')}>
            <InputNumber aria-label={t('Surplus Tolerance')} min={0} max={100} value={tolerance} onChange={(v) => setTolerance(Number(v ?? 0))} suffix="%" style={{ width: 130 }} />
          </Form.Item>
          <Button disabled={tolerance === saved || busy === 'save_settings'} onClick={() => run('save_settings', { receipt_tolerance_pct: tolerance }, { success: t('Saved tolerance'), refetch: [settings] })}>{t('Save')}</Button>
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
            { title: t('Order'), dataIndex: 'po' },
            { title: 'Item', key: 'n', render: (_: unknown, r) => <><div>{r.item}</div><Sku>{r.sku}</Sku></> },
            { title: t('Order'), dataIndex: 'ordered', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => formatQty(v, r.uom) },
            { title: t('Received'), dataIndex: 'received', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => <>{formatQty(v, r.uom)}{v > r.ordered && <> <Pill tone="warning">{t('Surplus')}</Pill></>}</> },
            { title: '', key: 'a', align: 'right', render: (_: unknown, r) => <Button size="small" onClick={() => openLine(r)}>{t('Receive')}</Button> },
          ]}
        />
      </Panel>
      <Modal
        open={!!target}
        title={target ? t('Receive {{item}}', { item: target.item }) : ''}
        okText={over ? t('Receive with surplus') : t('Receive')}
        cancelText={t('Cancel')}
        okButtonProps={{ disabled: !qty || blocked || !locationId }}
        confirmLoading={busy === 'receive_draft_line'}
        onOk={confirm}
        onCancel={() => setTarget(null)}
        afterOpenChange={(open) => open && qtyRef.current?.focus()}
        destroyOnHidden
      >
        {target && (
          <Form layout="vertical" style={{ marginTop: 16 }}>
            <Form.Item label={t('Quantity received')} extra={t('Ordered {{ordered}} · already received {{received}}', { ordered: formatQty(target.ordered, target.uom), received: formatQty(target.received, target.uom) })}>
              <InputNumber ref={qtyRef} min={0.0001} value={qty} onChange={(v) => setQty(v)} style={{ width: '100%' }} suffix={target.uom} />
            </Form.Item>
            <Form.Item label={t('Destination location')}>
              <Select value={locationId} onChange={setLocationId} options={locations.rows.map((l) => ({ value: l.id, label: l.name }))} />
            </Form.Item>
            <Form.Item label={t('Lot (optional)')}>
              <LotSelect itemId={target.item_id} value={lotId} onChange={setLotId} uom={target.uom} />
            </Form.Item>
            {blocked ? (
              <Alert type="error" showIcon message={t('Above the {{pct}}% tolerance', { pct: saved })} description={t('Maximum accepted: {{qty}}', { qty: formatQty(Math.max(0, max(target) - target.received), target.uom) })} />
            ) : over > 0 ? (
              <Alert type="warning" showIcon message={t('{{qty}} above the order', { qty: formatQty(over, target.uom) })} description={t('Within the {{pct}}% tolerance', { pct: saved })} />
            ) : null}
          </Form>
        )}
      </Modal>
    </>
  );
}
