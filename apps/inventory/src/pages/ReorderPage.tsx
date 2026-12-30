import { t } from '../i18n';
import { Table, theme } from 'antd';
import { useQuery } from '@flutics/sdk';
import { EmptyState, PageHeader, Panel, Pill, Sku, StatGrid, StatTile, queryFallback, tabular } from '../components/ui';
import { InlineField } from '../flutics-ui';
import { saveField, useRefetchOnChange } from '../hooks/useRun';
import { formatQty } from '../utils/labels';

type Item = { id: string; sku: string; name: string; uom: string; available: number; min_qty: number; reorder_qty: number };
type Alert_ = { id: string; sku: string; item_name: string; status: string; available_now: number; min_qty: number };
const num = (v: unknown) => Number(v ?? 0);

export function ReorderPage() {
  const { token } = theme.useToken();
  const list = useQuery<Record<string, unknown>>('stock_list', { filter: 'all', limit: 200 });
  const alerts = useQuery<Record<string, unknown>>('alerts_list');
  useRefetchOnChange(list);
  useRefetchOnChange(alerts);

  const fallback = queryFallback(list, t('Minimums and alerts'));
  if (fallback) return fallback;

  const items: Item[] = list.rows.map((r) => ({ id: String(r.id), sku: String(r.sku), name: String(r.name), uom: String(r.uom), available: num(r.available), min_qty: num(r.min_qty), reorder_qty: num(r.reorder_qty) }));
  const open: Alert_[] = alerts.rows.filter((a) => a.status !== 'resolved').map((a) => ({ id: String(a.id), sku: String(a.sku), item_name: String(a.item_name), status: String(a.status), available_now: num(a.available_now), min_qty: num(a.min_qty) }));
  const setQty = (i: Item, field: 'min_qty' | 'reorder_qty') => (qty: number | null) =>
    saveField('save_item', { sku: i.sku, name: i.name, [field]: qty ?? 0 }, [list, alerts]);

  return (
    <>
      <PageHeader eyebrow={t('Purchasing')} title={t('Minimums and alerts')} />
      <StatGrid min={200}>
        <StatTile label={t('Open alerts')} value={open.length} tone={open.length ? 'danger' : undefined} />
        <StatTile label={t('Items with minimum')} value={items.filter((i) => i.min_qty > 0).length} />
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
              { title: t('Available'), dataIndex: 'available', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => formatQty(v, r.uom) },
              { title: t('Minimum'), dataIndex: 'min_qty', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => <InlineField kind="number" label={t('Minimum stock for {{name}}', { name: r.name })} align="right" suffix={r.uom} value={v} required onSave={setQty(r, 'min_qty')} /> },
              { title: t('Lot'), dataIndex: 'reorder_qty', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => <InlineField kind="number" label={t('Reorder lot for {{name}}', { name: r.name })} align="right" suffix={r.uom} value={v} required onSave={setQty(r, 'reorder_qty')} /> },
            ]}
          />
        </Panel>
        <Panel padded={false}>
          {open.length === 0 ? (
            <EmptyState title={t('No open alerts')} description={t('Items below the minimum appear here.')} />
          ) : (
            open.map((a, n) => {
              const uom = items.find((i) => i.sku === a.sku)?.uom ?? 'un';
              return (
                <div key={a.id} style={{ padding: '14px 18px', borderTop: n ? `1px solid ${token.colorBorderSecondary}` : undefined, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
                  <div>
                    <Pill tone="danger">{t('Below minimum')}</Pill>
                    <div style={{ fontWeight: 600, marginTop: 6 }}>{a.item_name}</div>
                    <Sku>{a.sku}</Sku>
                  </div>
                  <div style={{ textAlign: 'right', ...tabular }}>
                    <div>{formatQty(a.available_now, uom)}</div>
                    <div style={{ fontSize: 12, color: token.colorTextTertiary }}>{t('min. {{qty}}', { qty: formatQty(a.min_qty, uom) })}</div>
                  </div>
                </div>
              );
            })
          )}
        </Panel>
      </div>
    </>
  );
}
