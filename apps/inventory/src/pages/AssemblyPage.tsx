import { t } from '../i18n';
import { useState } from 'react';
import { Button, Form, InputNumber, Modal, Progress, Select, Table, theme } from 'antd';
import { BuildOutlined, CheckCircleOutlined, ExportOutlined, ToolOutlined } from '@ant-design/icons';
import { Link, useQuery } from '@flutics/sdk';
import { FirstLocation } from '../components/FirstLocation';
import { EmptyState, PageHeader, Panel, Pill, RowCard, Sku, StatGrid, StatTile, queryFallback, tabular, toneColors } from '../components/ui';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { useRun } from '../hooks/useRun';
import { formatQty, relativeTime } from '../utils/labels';

type QueueRow = {
  sales_order_line_id: string | null;
  order_number: string;
  item_id: string;
  sku: string;
  name: string;
  reserved_qty: number;
  reserved_pct: number | null;
  assembly_started_at: string | null;
};

type Mode = { kind: 'assembly_consume'; row: QueueRow } | { kind: 'assembly_output'; row?: QueueRow };

export function AssemblyPage() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const queue = useQuery<QueueRow>('assembly_queue');
  const locations = useQuery<{ id: string; name: string }>('locations_list');
  const products = useQuery<{ id: string; sku: string; name: string; uom: string }>('stock_list', { filter: 'finished_good', limit: 200 });
  const { run, busy } = useRun();
  const [mode, setMode] = useState<Mode | null>(null);
  const [form] = Form.useForm();

  const fallback = queryFallback(queue, t('Assembly'));
  if (fallback) return fallback;
  const locFallback = queryFallback(locations, t('Assembly'));
  if (locFallback) return locFallback;
  if (!locations.rows.length) {
    return (
      <>
        <PageHeader eyebrow={t('Operation')} title={t('Assembly')} subtitle={t('Order lines with reserved material. Consume components and record the finished product.')} />
        <FirstLocation locations={locations} />
      </>
    );
  }

  const rows = queue.rows;
  const lines = rows.filter((r) => r.sales_order_line_id);
  const ready = rows.filter((r) => Number(r.reserved_pct ?? 0) >= 100).length;
  const started = rows.filter((r) => r.assembly_started_at).length;

  const open = (m: Mode) => {
    form.resetFields();
    form.setFieldsValue({
      sales_order_line_id: m.row?.sales_order_line_id ?? undefined,
      qty: m.kind === 'assembly_consume' ? Number(m.row.reserved_qty) : undefined,
      location_id: locations.rows[0]?.id,
    });
    setMode(m);
  };

  const submit = async () => {
    const v = await form.validateFields();
    const consume = mode?.kind === 'assembly_consume';
    const res = await run(
      'post_movement',
      {
        kind: mode!.kind,
        item_id: consume ? mode!.row!.item_id : v.output_item_id,
        from_location_id: consume ? v.location_id : undefined,
        to_location_id: consume ? undefined : v.location_id,
        qty: v.qty,
        sales_order_line_id: v.sales_order_line_id,
        reason: consume ? t('Assembly consume') : t('Assembly output'),
        client_ref: crypto.randomUUID(),
      },
      { success: consume ? t('Components consumed') : t('Registered production'), flushAlerts: true, refetch: [queue] },
    );
    if (res) setMode(null);
  };

  const pctCell = (r: QueueRow) => {
    const pct = Math.round(Number(r.reserved_pct ?? 0));
    const tone = pct >= 100 ? 'success' : pct > 0 ? 'warning' : 'neutral';
    return (
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', minWidth: 140 }}>
        <Progress percent={pct} showInfo={false} size="small" strokeColor={toneColors(token, tone).solid} style={{ margin: 0, flex: 1 }} />
        <span style={{ ...tabular, fontSize: 12.5, width: 36, textAlign: 'right' }}>{pct}%</span>
      </div>
    );
  };
  const stateCell = (r: QueueRow) =>
    r.assembly_started_at ? (
      <Pill tone="primary">{t('In assembly')} · {relativeTime(r.assembly_started_at)}</Pill>
    ) : Number(r.reserved_pct ?? 0) >= 100 ? (
      <Pill tone="success">{t('Ready to assemble')}</Pill>
    ) : (
      <Pill tone="warning">{t('Waiting for material')}</Pill>
    );
  const consumeBtn = (r: QueueRow) => (
    <Button size="small" icon={<ToolOutlined />} onClick={() => open({ kind: 'assembly_consume', row: r })}>
      {t('Consume')}
    </Button>
  );

  const lineOptions = Array.from(new Map(lines.map((r) => [r.sales_order_line_id!, r])).values()).map((r) => ({ value: r.sales_order_line_id!, label: `${r.order_number} · ${r.sku}` }));

  return (
    <>
      <PageHeader
        eyebrow={t('Operation')}
        title={t('Assembly')}
        subtitle={t('Order lines with reserved material. Consume components and record the finished product.')}
        extra={
          <Button type="primary" icon={<ExportOutlined />} onClick={() => open({ kind: 'assembly_output' })} disabled={!lineOptions.length}>
            {t('Register production')}
          </Button>
        }
      />

      <StatGrid min={mobile ? 150 : 200}>
        <StatTile label={t('In queue')} value={rows.length} icon={<BuildOutlined />} hint={t('reserved components')} />
        <StatTile label={t('Ready to assemble')} value={ready} tone={ready ? 'success' : undefined} icon={<CheckCircleOutlined />} hint={t('100% reserved')} />
        <StatTile label={t('In assembly')} value={started} tone={started ? 'primary' : undefined} icon={<ToolOutlined />} hint={t('consumption started')} />
      </StatGrid>

      <Panel title={t('Assembly queue')} padded={false}>
        {rows.length === 0 ? (
          <EmptyState icon={<BuildOutlined />} title={t('Empty queue')} description={t('When a sales order reserves components, the lines appear here.')} />
        ) : mobile ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 10 }}>
            {rows.map((r) => (
              <RowCard key={`${r.sales_order_line_id}-${r.item_id}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                  <span style={{ fontWeight: 650, ...tabular }}>{r.order_number}</span>
                  {stateCell(r)}
                </div>
                <Link to={`/item/${r.item_id}`} style={{ display: 'block', marginTop: 8, fontWeight: 600, color: token.colorText }}>{r.name}</Link>
                <div style={{ marginTop: 3 }}><Sku>{r.sku}</Sku></div>
                <div style={{ marginTop: 10 }}>{pctCell(r)}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                  <span style={{ ...tabular, fontSize: 12.5, color: token.colorTextSecondary }}>{t('Reserved')} {formatQty(r.reserved_qty)}</span>
                  {consumeBtn(r)}
                </div>
              </RowCard>
            ))}
          </div>
        ) : (
          <Table<QueueRow>
            rowKey={(r) => `${r.sales_order_line_id}-${r.item_id}`}
            dataSource={rows}
            pagination={false}
            scroll={{ x: 860 }}
            columns={[
              { title: t('Order'), dataIndex: 'order_number', width: 120, render: (v) => <span style={{ fontWeight: 650, ...tabular }}>{String(v)}</span> },
              {
                title: t('Component'),
                key: 'item',
                render: (_, r) => (
                  <div>
                    <Link to={`/item/${r.item_id}`} style={{ fontWeight: 600, color: token.colorText }}>{r.name}</Link>
                    <div style={{ marginTop: 3 }}><Sku>{r.sku}</Sku></div>
                  </div>
                ),
              },
              { title: t('Reserved'), dataIndex: 'reserved_qty', align: 'right', width: 110, render: (v) => <b style={tabular}>{formatQty(Number(v))}</b> },
              { title: t('Line reservation'), key: 'pct', width: 200, render: (_, r) => pctCell(r) },
              { title: t('Status'), key: 'state', width: 210, render: (_, r) => stateCell(r) },
              { title: '', key: 'act', align: 'right', width: 120, render: (_, r) => consumeBtn(r) },
            ]}
          />
        )}
      </Panel>

      <Modal
        open={Boolean(mode)}
        title={mode?.kind === 'assembly_consume' ? t('Consume {{sku}}', { sku: mode.row.sku }) : t('Register production')}
        okText={mode?.kind === 'assembly_consume' ? t('Consume') : t('Register')}
        cancelText={t('Cancel')}
        onOk={submit}
        onCancel={() => setMode(null)}
        confirmLoading={busy === 'post_movement'}
        forceRender
      >
        <Form form={form} layout="vertical" requiredMark={false} style={{ marginTop: 12 }}>
          <Form.Item name="sales_order_line_id" label={t('Order line')} rules={[{ required: true, message: t('Choose order line') }]}>
            <Select options={lineOptions} disabled={mode?.kind === 'assembly_consume'} placeholder={t('Select')} />
          </Form.Item>
          {mode?.kind === 'assembly_output' && (
            <Form.Item name="output_item_id" label={t('Finished product')} rules={[{ required: true, message: t('Choose the product') }]}>
              <Select showSearch optionFilterProp="label" placeholder={t('Select')} options={products.rows.map((p) => ({ value: p.id, label: `${p.sku} · ${p.name}` }))} />
            </Form.Item>
          )}
          <Form.Item name="location_id" label={mode?.kind === 'assembly_consume' ? t('Exit location') : t('Destination location')} rules={[{ required: true, message: t('Choose the location') }]}>
            <Select options={locations.rows.map((l) => ({ value: l.id, label: l.name }))} />
          </Form.Item>
          <Form.Item name="qty" label={t('Quantity')} rules={[{ required: true, message: t('Enter the quantity') }, { type: 'number', min: 0.0001, message: t('Must be greater than zero') }]}>
            <InputNumber style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
