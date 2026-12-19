import { useMemo, useState } from 'react';
import { Button, Input, InputNumber, Select, Table } from 'antd';
import { useQuery } from '@flutics/sdk';
import { FirstLocation } from '../components/FirstLocation';
import { EmptyState, PageHeader, Panel, Sku, queryFallback, tabular } from '../components/ui';
import { useDebounced } from '../hooks/useBreakpoint';
import { useRun } from '../hooks/useRun';
import { formatQty, relativeTime } from '../utils/labels';

type Line = { id: string; sku: string; name: string; uom: string; lot_key: string; on_hand: number; reserved: number; key: string };
type Recent = { id: string; created_at: string; location: string; reason: string; lines: number; changed: number };

export function CountSheetPage() {
  const locations = useQuery<{ id: string; name: string }>('locations_list');
  const [location, setLocation] = useState<string>();
  const [term, setTerm] = useState('');
  const q = useDebounced(term.trim());
  const [reason, setReason] = useState('');
  const [counted, setCounted] = useState<Record<string, number | null>>({});
  const lines = useQuery<Line>('count_sheet_lines', { location_id: location, q: q || undefined }, { enabled: Boolean(location) });
  const recent = useQuery<Recent>('count_sheets_recent');
  const { run, busy } = useRun();

  const rows = useMemo(() => lines.rows.map((r) => ({ ...r, key: `${r.id}|${r.lot_key}`, on_hand: Number(r.on_hand), reserved: Number(r.reserved) })), [lines.rows]);
  // Only items someone typed a count for are sent; a blank cell means "not counted".
  const filled = Object.entries(counted).filter(([, v]) => v != null);
  const changed = filled.filter(([key, v]) => v !== rows.find((r) => r.key === key)?.on_hand).length;

  const locFallback = queryFallback(locations, 'Contagem');
  if (locFallback) return locFallback;
  if (!locations.rows.length) {
    return (
      <>
        <PageHeader title="Contagem" subtitle="Conte uma prateleira de uma vez. Só os itens que você preencher e que diferem do saldo geram ajuste." />
        <FirstLocation locations={locations} />
      </>
    );
  }
  if (location) {
    const linesFallback = queryFallback(lines, 'Contagem');
    if (linesFallback) return linesFallback;
  }

  const submit = async () => {
    const res = await run(
      'post_count_sheet',
      { location_id: location, reason: reason.trim(), lines: filled.map(([key, qty]) => { const [item_id, lot_key] = key.split('|'); return { item_id, qty, ...(lot_key ? { lot_key } : {}) }; }), client_ref: crypto.randomUUID() },
      { success: 'Contagem registrada', flushAlerts: true, refetch: [lines, recent] },
    );
    if (res) setCounted({});
  };

  return (
    <>
      <PageHeader title="Contagem" subtitle="Conte uma prateleira de uma vez. Só os itens que você preencher e que diferem do saldo geram ajuste." />
      <Panel>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
          <Select
            style={{ minWidth: 220 }}
            placeholder="Local contado"
            value={location}
            onChange={(v) => { setLocation(v); setCounted({}); }}
            options={locations.rows.map((l) => ({ value: l.id, label: l.name }))}
          />
          <Input.Search style={{ maxWidth: 260 }} placeholder="Buscar SKU ou nome" allowClear value={term} onChange={(e) => setTerm(e.target.value)} />
          <Input style={{ flex: '1 1 240px' }} maxLength={400} placeholder="Motivo (ex.: inventário de dezembro)" value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <Table<Line>
          size="middle"
          pagination={false}
          loading={lines.loading}
          dataSource={rows}
          rowKey="key"
          scroll={{ x: 640 }}
          locale={{ emptyText: <EmptyState title={location ? 'Nenhum item encontrado' : 'Escolha o local para começar'} /> }}
          columns={[
            { title: 'Item', key: 'n', render: (_: unknown, r) => <><div>{r.name}</div><Sku>{r.sku}</Sku>{r.lot_key && <div style={{ opacity: 0.65 }}>Lote {r.lot_key}</div>}</> },
            { title: 'Saldo no sistema', dataIndex: 'on_hand', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => formatQty(v, r.uom) },
            {
              title: 'Contado',
              key: 'c',
              align: 'right',
              render: (_: unknown, r) => (
                <InputNumber
                  min={0}
                  aria-label={`Contagem de ${r.sku}`}
                  value={counted[r.key] ?? null}
                  onChange={(v) => setCounted((c) => ({ ...c, [r.key]: v }))}
                  style={{ width: 120 }}
                />
              ),
            },
            {
              title: 'Diferença',
              key: 'd',
              align: 'right',
              onCell: () => ({ style: tabular }),
              render: (_: unknown, r) => {
                const v = counted[r.key];
                return v == null || v === r.on_hand ? '—' : formatQty(v - r.on_hand, r.uom);
              },
            },
          ]}
        />
        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 12 }}>
          <span style={{ opacity: 0.65 }}>{filled.length} contados, {changed} com diferença</span>
          <Button type="primary" disabled={!location || !filled.length || !reason.trim() || !!busy} loading={busy === 'post_count_sheet'} onClick={submit}>
            Registrar contagem
          </Button>
        </div>
      </Panel>
      <Panel title="Contagens recentes" padded={false} style={{ marginTop: 16, overflow: 'hidden' }}>
        <Table<Recent>
          size="middle"
          pagination={false}
          dataSource={recent.rows}
          rowKey="id"
          locale={{ emptyText: <EmptyState title="Nenhuma contagem em lote ainda" /> }}
          columns={[
            { title: 'Quando', dataIndex: 'created_at', render: (d: string) => relativeTime(d) },
            { title: 'Local', dataIndex: 'location' },
            { title: 'Motivo', dataIndex: 'reason' },
            { title: 'Itens', dataIndex: 'lines', align: 'right' },
            { title: 'Ajustados', dataIndex: 'changed', align: 'right' },
          ]}
        />
      </Panel>
    </>
  );
}
