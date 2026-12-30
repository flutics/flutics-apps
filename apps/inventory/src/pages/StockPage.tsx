import { useEffect, useMemo, useState } from 'react';
import { localizedList } from '../flutics-ui';
import { t } from '../i18n';
import { Button, Checkbox, Dropdown, Input, Modal, Segmented, Select, Table, Tooltip, theme } from 'antd';
import {
  AlertOutlined,
  AppstoreOutlined,
  DatabaseOutlined,
  DeleteOutlined,
  DownloadOutlined,
  UploadOutlined,
  EllipsisOutlined,
  FileTextOutlined,
  ArrowDownOutlined,
  PlusOutlined,
  SearchOutlined,
  StopOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Link, navigateApp, toast, useQuery } from '@flutics/sdk';
import { EmptyState, Meter, PageHeader, Panel, Pill, RowCard, Sku, StatGrid, StatTile, queryFallback, tabular, toneColors } from '../components/ui';
import { ItemFormModal } from '../components/ItemFormModal';
import { ItemImportModal } from '../components/ItemImportModal';
import { ReorderModal, type ReorderStockRow } from '../components/ReorderModal';
import { useBreakpoint, useDebounced } from '../hooks/useBreakpoint';
import { useRun } from '../hooks/useRun';
import { exportCsv } from '../utils/exportCsv';
import { stockReceiptMoveSearch } from '../utils/stockReceiptNav';
import { ITEM_KIND, SITUATION, formatQty } from '../utils/labels';
import { suggestReorderQty } from '../utils/reorder';

type KpiRow = { active_items: number; below_min: number; stockouts: number; alerts_open: number; drafts_open: number };

type StockRow = {
  id: string;
  sku: string;
  name: string;
  kind: string;
  uom: string;
  min_qty: number;
  reorder_qty: number;
  supplier_id?: string | null;
  on_hand: number;
  reserved: number;
  available: number;
  incoming_qty: number;
  situation: string;
};

type LocRow = { id: string; code: string; name: string };

const FILTERS = localizedList([
  { value: 'all', label: 'All' },
  { value: 'attention', label: 'Needs attention' },
  { value: 'low_stock', label: 'Low stock' },
  { value: 'raw_material', label: 'Raw material' },
  { value: 'component', label: 'Components' },
  { value: 'finished_good', label: 'Finished goods' },
]);

export function StockPage() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const [filter, setFilter] = useState('all');
  const [term, setTerm] = useState('');
  const q = useDebounced(term.trim());
  const [locationId, setLocationId] = useState<string | undefined>();
  const [creating, setCreating] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [reorderOpen, setReorderOpen] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);
  const [modal, modalCtx] = Modal.useModal();
  const kpis = useQuery<KpiRow>('stock_kpis');
  const locations = useQuery<LocRow>('locations_list');
  const canSeed = useQuery<{ admin: boolean }>('can_seed').rows[0]?.admin === true;
  // ponytail: one 200-row page (query max) with client paging; add offset paging past 200 items.
  const list = useQuery<StockRow>('stock_list', { filter, q: q || undefined, location_id: locationId, limit: 200, offset: 0 });
  const { run, busy } = useRun();
  const lowStock = filter === 'low_stock';

  useEffect(() => {
    setSelectedRowKeys([]);
  }, [filter, q, locationId]);

  const selectedItems = useMemo(
    () => list.rows.filter((r) => selectedRowKeys.includes(r.id)) as ReorderStockRow[],
    [list.rows, selectedRowKeys],
  );

  const k = kpis.rows[0];
  const n = (v: unknown) => (k ? Number(v ?? 0) : '—');
  const filtered = filter !== 'all' || q || locationId;

  const onExportCsv = () => {
    if (list.rows.length >= 200) toast(t('The list is limited to 200 rows. Refine the search to export the rest.'));
    void exportCsv(
      'estoque.csv',
      ['SKU', t('Name'), t('Type'), t('Unit'), t('In stock'), t('Reserved'), t('Available'), t('Minimum'), t('Incoming'), t('Status')],
      list.rows.map((r) => [r.sku, r.name, ITEM_KIND[r.kind] ?? r.kind, r.uom, r.on_hand, r.reserved, r.available, r.min_qty, r.incoming_qty, SITUATION[r.situation]?.label ?? r.situation]),
    );
  };

  const seed = () => run('seed_sample_data', {}, { success: t('Sample data loaded'), refetch: [list, kpis, locations] });
  const clear = () =>
    modal.confirm({
      title: t('Remove sample data?'),
      content: t('Sample items, suppliers, purchase drafts, and movements will be deleted. Your real records are not affected.'),
      okText: t('Remove'),
      okButtonProps: { danger: true },
      cancelText: t('Cancel'),
      onOk: () => run('clear_sample_data', {}, { success: t('Sample data removed'), refetch: [list, kpis, locations] }),
    });

  const fallback = queryFallback(list, t('Inventory'));
  if (fallback) return fallback;

  const clearFilters = () => {
    setFilter('all');
    setTerm('');
    setLocationId(undefined);
  };

  const situationTone = (s: string) => SITUATION[s]?.tone ?? 'neutral';
  const restock = (itemId: string, e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    navigateApp('/movimentar', stockReceiptMoveSearch(itemId));
  };

  const availableCell = (r: StockRow, width: number | string) => {
    const tone = situationTone(r.situation);
    const c = toneColors(token, tone);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
        <span style={{ ...tabular, fontWeight: 650, color: tone === 'success' ? token.colorText : c.fg }}>{formatQty(r.available, r.uom)}</span>
        <Meter value={Number(r.available)} min={Number(r.min_qty)} tone={tone} width={width} />
      </div>
    );
  };

  return (
    <>
      {modalCtx}
      <PageHeader
        title={t('Stock')}
        hideTitle={mobile}
        subtitle={k ? t('{{n}} active items', { n: Number(k.active_items) }) : t('Balances per item in all locations')}
        extra={
          <>
            {!mobile && (
              <>
                <Button icon={<UploadOutlined />} onClick={() => setImportOpen(true)}>
                  {t('Import CSV')}
                </Button>
                <Button icon={<DownloadOutlined />} onClick={onExportCsv} disabled={!list.rows.length}>
                  {t('Export CSV')}
                </Button>
              </>
            )}
            <Button icon={<FileTextOutlined />} loading={busy === 'generate_purchase_drafts'} onClick={async () => {
              const res = await run('generate_purchase_drafts', { scope: 'low_stock', client_ref: crypto.randomUUID() }, { success: t('Replenishment purchase drafts generated'), refetch: [list, kpis] });
              if (res) navigateApp('/minutas');
            }}>
              {t('Generate purchase drafts')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              {t('New item')}
            </Button>
            <Dropdown
              trigger={['click']}
              menu={{
                items: [
                  ...(mobile
                    ? [
                        { key: 'import', icon: <UploadOutlined />, label: t('Import CSV'), onClick: () => setImportOpen(true) },
                        { key: 'csv', icon: <DownloadOutlined />, label: t('Export CSV'), disabled: !list.rows.length, onClick: onExportCsv },
                      ]
                    : []),
                  ...(canSeed ? [
                    { key: 'seed', icon: <DatabaseOutlined />, label: t('Load sample data'), onClick: seed },
                    { key: 'clear', icon: <DeleteOutlined />, label: t('Remove sample data'), danger: true, onClick: clear },
                  ] : []),
                ],
              }}
            >
              <Button icon={<EllipsisOutlined />} aria-label={t('More actions')} />
            </Dropdown>
          </>
        }
      />

      <StatGrid min={mobile ? 150 : 180}>
        {!mobile && <StatTile label={t('Active items')} value={n(k?.active_items)} icon={<AppstoreOutlined />} hint={t('registered and active')} />}
        <StatTile
          label={t('Below minimum')}
          value={n(k?.below_min)}
          tone={k?.below_min ? 'warning' : undefined}
          icon={<WarningOutlined />}
          hint={t('available < minimum')}
          active={filter === 'attention'}
          onClick={() => setFilter(filter === 'attention' ? 'all' : 'attention')}
        />
        <StatTile label={t('Out of stock')} value={n(k?.stockouts)} tone={k?.stockouts ? 'danger' : undefined} icon={<StopOutlined />} hint={t('zero balance in all locations')} />
        <StatTile label={t('Active alerts')} value={n(k?.alerts_open)} tone={k?.alerts_open ? 'danger' : undefined} icon={<AlertOutlined />} hint={t('open + acknowledged')} onClick={() => navigateApp('/alertas')} />
        <StatTile label={t('Draft purchase drafts')} value={n(k?.drafts_open)} tone={k?.drafts_open ? 'warning' : undefined} icon={<FileTextOutlined />} hint={t('awaiting approval')} onClick={() => navigateApp('/minutas')} />
      </StatGrid>

      <Panel padded={false}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', padding: 14, borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
          <div style={{ overflowX: 'auto', maxWidth: '100%', flex: mobile ? '1 1 100%' : undefined }}>
            <Segmented value={filter} onChange={(v) => setFilter(String(v))} options={FILTERS} />
          </div>
          <div style={{ flex: 1 }} />
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
            placeholder={t('Search SKU or name')}
            value={term}
            maxLength={80}
            onChange={(e) => setTerm(e.target.value)}
            style={{ width: mobile ? '100%' : 240 }}
          />
          <Select
            allowClear
            placeholder={t('All locations')}
            style={{ width: mobile ? '100%' : 200 }}
            options={locations.rows.map((l) => ({ value: l.id, label: l.name }))}
            value={locationId}
            onChange={setLocationId}
          />
        </div>

        {lowStock && list.rows.length > 0 && (
          <div style={{ padding: '10px 14px', borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
            <Button type="primary" disabled={!selectedItems.length} onClick={() => setReorderOpen(true)}>
              {selectedItems.length ? t('Generate purchase order ({{n}})', { n: selectedItems.length }) : t('Generate purchase order')}
            </Button>
          </div>
        )}

        {list.rows.length === 0 ? (
          filtered ? (
            <EmptyState
              title={t('No items found')}
              description={t('Adjust the search or filters.')}
              icon={<SearchOutlined />}
              action={{ label: t('Clear filters'), onClick: clearFilters }}
            />
          ) : (
            <EmptyState
              title={t('Your stock is empty')}
              description={t('Create items to see balances, alerts, and purchase drafts.')}
              action={{ label: t('New item'), onClick: () => setCreating(true) }}
              secondary={{ label: t('Import CSV'), onClick: () => setImportOpen(true) }}
            />
          )
        ) : mobile ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 10 }}>
            {list.rows.map((r) => (
              <RowCard key={r.id} onClick={() => navigateApp(`/item/${r.id}`)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
                  {lowStock && (
                    <Checkbox
                      checked={selectedRowKeys.includes(r.id)}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        e.stopPropagation();
                        setSelectedRowKeys((keys) =>
                          e.target.checked ? [...keys, r.id] : keys.filter((k) => k !== r.id),
                        );
                      }}
                    />
                  )}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 600, lineHeight: 1.35 }}>{r.name}</div>
                    <div style={{ marginTop: 4 }}>
                      <Sku>{r.sku}</Sku>
                    </div>
                  </div>
                  <Pill tone={situationTone(r.situation)}>{SITUATION[r.situation]?.label ?? r.situation}</Pill>
                </div>
                <div style={{ marginTop: 12 }}>
                  <Meter value={Number(r.available)} min={Number(r.min_qty)} tone={situationTone(r.situation)} />
                </div>
                <div style={{ ...tabular, display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 12.5, color: token.colorTextSecondary }}>
                  <span>
                    {t('Avail.')} <b style={{ color: token.colorText }}>{formatQty(r.available, r.uom)}</b> · {t('min.')} {formatQty(r.min_qty, r.uom)}
                  </span>
                  {Number(r.incoming_qty) > 0 && <span>+{formatQty(r.incoming_qty)} {t('incoming')}</span>}
                </div>
                {lowStock && (
                  <div style={{ marginTop: 6, fontSize: 12.5, color: token.colorTextSecondary }}>
                    {t('Suggestion:')} <b style={{ color: token.colorText }}>{formatQty(suggestReorderQty(r), r.uom)}</b>
                  </div>
                )}
                {r.situation !== 'ok' && (
                  <Button size="small" type="primary" ghost icon={<ArrowDownOutlined />} style={{ marginTop: 10 }} onClick={(e) => restock(r.id, e)} onKeyDown={(e) => e.stopPropagation()}>
                    {t('Restock')}
                  </Button>
                )}
              </RowCard>
            ))}
          </div>
        ) : (
          <Table<StockRow>
            className="inv-clickrows"
            rowKey="id"
            loading={list.loading}
            dataSource={list.rows}
            pagination={list.rows.length > 50 ? { pageSize: 50, showSizeChanger: false } : false}
            rowSelection={
              lowStock
                ? {
                    selectedRowKeys,
                    onChange: (keys) => setSelectedRowKeys(keys as string[]),
                  }
                : undefined
            }
            onRow={(r) => ({ onClick: () => navigateApp(`/item/${r.id}`) })}
            scroll={{ x: lowStock ? 1040 : 960 }}
            columns={[
              {
                title: t('Item'),
                key: 'item',
                render: (_, r) => (
                  <div style={{ minWidth: 0 }}>
                    <Link to={`/item/${r.id}`} style={{ color: token.colorText, fontWeight: 600 }}>
                      {r.name}
                    </Link>
                    <div style={{ marginTop: 3 }}>
                      <Sku>{r.sku}</Sku>
                    </div>
                  </div>
                ),
              },
              { title: t('Type'), dataIndex: 'kind', width: 130, render: (v: string) => <span style={{ color: token.colorTextSecondary }}>{ITEM_KIND[v] ?? v}</span> },
              { title: t('On hand'), dataIndex: 'on_hand', align: 'right', width: 110, render: (v: number) => <span style={tabular}>{formatQty(v)}</span> },
              { title: t('Reserved'), dataIndex: 'reserved', align: 'right', width: 110, render: (v: number) => <span style={{ ...tabular, color: Number(v) ? undefined : token.colorTextTertiary }}>{formatQty(v)}</span> },
              {
                title: <Tooltip title={t('available = on hand − reserved')}>{t('Available')}</Tooltip>,
                key: 'available',
                align: 'right',
                width: 150,
                render: (_, r) => availableCell(r, 110),
              },
              { title: t('Minimum'), dataIndex: 'min_qty', align: 'right', width: 100, render: (v: number, r) => <span style={{ ...tabular, color: token.colorTextSecondary }}>{formatQty(v, r.uom)}</span> },
              { title: t('Incoming'), dataIndex: 'incoming_qty', align: 'right', width: 100, render: (v: number) => <span style={{ ...tabular, color: Number(v) ? token.colorText : token.colorTextTertiary }}>{Number(v) ? `+${formatQty(v)}` : '—'}</span> },
              ...(lowStock
                ? [
                    {
                      title: t('Suggestion'),
                      key: 'suggest',
                      align: 'right' as const,
                      width: 100,
                      render: (_: unknown, r: StockRow) => <span style={tabular}>{formatQty(suggestReorderQty(r), r.uom)}</span>,
                    },
                  ]
                : []),
              { title: t('Status'), dataIndex: 'situation', width: 170, render: (v: string) => <Pill tone={situationTone(v)}>{SITUATION[v]?.label ?? v}</Pill> },
              {
                title: t('Actions'),
                key: 'actions',
                width: 130,
                render: (_, r) =>
                  r.situation === 'ok' ? null : (
                    <Button size="small" icon={<ArrowDownOutlined />} onClick={(e) => restock(r.id, e)}>
                      {t('Restock')}
                    </Button>
                  ),
              },
            ]}
          />
        )}
      </Panel>

      <ItemFormModal open={creating} onClose={() => setCreating(false)} refetch={[list, kpis]} />
      <ItemImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onDone={() => {
          void list.refetch();
          void kpis.refetch();
        }}
      />
      <ReorderModal open={reorderOpen} onClose={() => setReorderOpen(false)} items={selectedItems} refetch={list} />
    </>
  );
}
