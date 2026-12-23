import { useEffect, useMemo, useState } from 'react';
import { Button, Checkbox, Dropdown, Input, Modal, Segmented, Select, Table, theme } from 'antd';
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

const FILTERS = [
  { value: 'all', label: 'Todos' },
  { value: 'attention', label: 'Precisa de atenção' },
  { value: 'low_stock', label: 'Estoque baixo' },
  { value: 'raw_material', label: 'Matéria-prima' },
  { value: 'component', label: 'Componentes' },
  { value: 'finished_good', label: 'Acabados' },
];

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
    if (list.rows.length >= 200) toast('A lista tem o limite de 200 linhas. Refine a busca para exportar o restante.');
    void exportCsv(
      'estoque.csv',
      ['SKU', 'Nome', 'Tipo', 'Unidade', 'Em estoque', 'Reservado', 'Disponível', 'Mínimo', 'A receber', 'Situação'],
      list.rows.map((r) => [r.sku, r.name, ITEM_KIND[r.kind] ?? r.kind, r.uom, r.on_hand, r.reserved, r.available, r.min_qty, r.incoming_qty, SITUATION[r.situation]?.label ?? r.situation]),
    );
  };

  const seed = () => run('seed_sample_data', {}, { success: 'Dados de exemplo carregados', refetch: [list, kpis, locations] });
  const clear = () =>
    modal.confirm({
      title: 'Remover dados de exemplo?',
      content: 'Itens, fornecedores, minutas e movimentações de exemplo serão apagados. Seus cadastros reais não são afetados.',
      okText: 'Remover',
      okButtonProps: { danger: true },
      cancelText: 'Cancelar',
      onOk: () => run('clear_sample_data', {}, { success: 'Dados de exemplo removidos', refetch: [list, kpis, locations] }),
    });

  const fallback = queryFallback(list, 'Estoque');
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
        title="Estoque"
        subtitle={k ? `${Number(k.active_items)} itens ativos · disponível = em estoque − reservado` : 'Saldos por item em todos os locais'}
        extra={
          <>
            {!mobile && (
              <>
                <Button icon={<UploadOutlined />} onClick={() => setImportOpen(true)}>
                  Importar CSV
                </Button>
                <Button icon={<DownloadOutlined />} onClick={onExportCsv} disabled={!list.rows.length}>
                  Exportar CSV
                </Button>
              </>
            )}
            <Button icon={<FileTextOutlined />} loading={busy === 'generate_purchase_drafts'} onClick={async () => {
              const res = await run('generate_purchase_drafts', { scope: 'low_stock', client_ref: crypto.randomUUID() }, { success: 'Minutas de reposição geradas', refetch: [list, kpis] });
              if (res) navigateApp('/minutas');
            }}>
              Gerar minutas
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              Novo item
            </Button>
            <Dropdown
              trigger={['click']}
              menu={{
                items: [
                  ...(mobile
                    ? [
                        { key: 'import', icon: <UploadOutlined />, label: 'Importar CSV', onClick: () => setImportOpen(true) },
                        { key: 'csv', icon: <DownloadOutlined />, label: 'Exportar CSV', disabled: !list.rows.length, onClick: onExportCsv },
                      ]
                    : []),
                  ...(canSeed ? [
                    { key: 'seed', icon: <DatabaseOutlined />, label: 'Carregar dados de exemplo', onClick: seed },
                    { key: 'clear', icon: <DeleteOutlined />, label: 'Remover dados de exemplo', danger: true, onClick: clear },
                  ] : []),
                ],
              }}
            >
              <Button icon={<EllipsisOutlined />} aria-label="Mais ações" />
            </Dropdown>
          </>
        }
      />

      <StatGrid min={mobile ? 150 : 180}>
        {!mobile && <StatTile label="Itens ativos" value={n(k?.active_items)} icon={<AppstoreOutlined />} hint="cadastrados e ativos" />}
        <StatTile
          label="Abaixo do mínimo"
          value={n(k?.below_min)}
          tone={k?.below_min ? 'warning' : undefined}
          icon={<WarningOutlined />}
          hint="disponível < mínimo"
          active={filter === 'attention'}
          onClick={() => setFilter(filter === 'attention' ? 'all' : 'attention')}
        />
        <StatTile label="Sem estoque" value={n(k?.stockouts)} tone={k?.stockouts ? 'danger' : undefined} icon={<StopOutlined />} hint="saldo zerado em todos os locais" />
        <StatTile label="Alertas ativos" value={n(k?.alerts_open)} tone={k?.alerts_open ? 'danger' : undefined} icon={<AlertOutlined />} hint="abertos + reconhecidos" onClick={() => navigateApp('/alertas')} />
        <StatTile label="Minutas em rascunho" value={n(k?.drafts_open)} tone={k?.drafts_open ? 'warning' : undefined} icon={<FileTextOutlined />} hint="aguardando aprovação" onClick={() => navigateApp('/minutas')} />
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
            placeholder="Buscar SKU ou nome"
            value={term}
            maxLength={80}
            onChange={(e) => setTerm(e.target.value)}
            style={{ width: mobile ? '100%' : 240 }}
          />
          <Select
            allowClear
            placeholder="Todos os locais"
            style={{ width: mobile ? '100%' : 200 }}
            options={locations.rows.map((l) => ({ value: l.id, label: l.name }))}
            value={locationId}
            onChange={setLocationId}
          />
        </div>

        {lowStock && list.rows.length > 0 && (
          <div style={{ padding: '10px 14px', borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
            <Button type="primary" disabled={!selectedItems.length} onClick={() => setReorderOpen(true)}>
              {selectedItems.length ? `Gerar pedido de compra (${selectedItems.length})` : 'Gerar pedido de compra'}
            </Button>
          </div>
        )}

        {list.rows.length === 0 ? (
          filtered ? (
            <EmptyState
              title="Nenhum item encontrado"
              description="Ajuste a busca ou os filtros."
              icon={<SearchOutlined />}
              action={{ label: 'Limpar filtros', onClick: clearFilters }}
            />
          ) : (
            <EmptyState
              title="Seu estoque está vazio"
              description="Cadastre itens para ver saldos, alertas e minutas de compra."
              action={{ label: 'Novo item', onClick: () => setCreating(true) }}
              secondary={{ label: 'Importar CSV', onClick: () => setImportOpen(true) }}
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
                    Disp. <b style={{ color: token.colorText }}>{formatQty(r.available, r.uom)}</b> · mín. {formatQty(r.min_qty, r.uom)}
                  </span>
                  {Number(r.incoming_qty) > 0 && <span>+{formatQty(r.incoming_qty)} a receber</span>}
                </div>
                {lowStock && (
                  <div style={{ marginTop: 6, fontSize: 12.5, color: token.colorTextSecondary }}>
                    Sugestão: <b style={{ color: token.colorText }}>{formatQty(suggestReorderQty(r), r.uom)}</b>
                  </div>
                )}
                {r.situation !== 'ok' && (
                  <Button size="small" type="primary" ghost icon={<ArrowDownOutlined />} style={{ marginTop: 10 }} onClick={(e) => restock(r.id, e)} onKeyDown={(e) => e.stopPropagation()}>
                    Repor estoque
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
                title: 'Item',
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
              { title: 'Tipo', dataIndex: 'kind', width: 130, render: (v: string) => <span style={{ color: token.colorTextSecondary }}>{ITEM_KIND[v] ?? v}</span> },
              { title: 'Em estoque', dataIndex: 'on_hand', align: 'right', width: 110, render: (v: number) => <span style={tabular}>{formatQty(v)}</span> },
              { title: 'Reservado', dataIndex: 'reserved', align: 'right', width: 110, render: (v: number) => <span style={{ ...tabular, color: Number(v) ? undefined : token.colorTextTertiary }}>{formatQty(v)}</span> },
              { title: 'Disponível', key: 'available', align: 'right', width: 150, render: (_, r) => availableCell(r, 110) },
              { title: 'Mínimo', dataIndex: 'min_qty', align: 'right', width: 100, render: (v: number, r) => <span style={{ ...tabular, color: token.colorTextSecondary }}>{formatQty(v, r.uom)}</span> },
              { title: 'A receber', dataIndex: 'incoming_qty', align: 'right', width: 100, render: (v: number) => <span style={{ ...tabular, color: Number(v) ? token.colorText : token.colorTextTertiary }}>{Number(v) ? `+${formatQty(v)}` : '—'}</span> },
              ...(lowStock
                ? [
                    {
                      title: 'Sugestão',
                      key: 'suggest',
                      align: 'right' as const,
                      width: 100,
                      render: (_: unknown, r: StockRow) => <span style={tabular}>{formatQty(suggestReorderQty(r), r.uom)}</span>,
                    },
                  ]
                : []),
              { title: 'Situação', dataIndex: 'situation', width: 170, render: (v: string) => <Pill tone={situationTone(v)}>{SITUATION[v]?.label ?? v}</Pill> },
              {
                title: 'Ações',
                key: 'actions',
                width: 130,
                render: (_, r) =>
                  r.situation === 'ok' ? null : (
                    <Button size="small" icon={<ArrowDownOutlined />} onClick={(e) => restock(r.id, e)}>
                      Repor estoque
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
