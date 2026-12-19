import { useMemo, useState } from 'react';
import { Button, Input, Segmented, Select } from 'antd';
import { DownloadOutlined, PlusOutlined, ShoppingOutlined } from '@ant-design/icons';
import { navigateApp, toast, useQuery } from '@flutics/sdk';
import { queryFallback, useDebounced, useRefetchOnChange } from '../flutics-ui';
import { InvoiceForm } from '../components/forms';
import { InvoiceTable, type InvoiceRow } from '../components/InvoiceTable';
import { MetricStrip } from '../components/MetricStrip';
import { EmptyState, PageHeader, Panel } from '../components/ui';
import { fromMinor } from '../flutics-ui';
import { exportCsv } from '../utils/exportCsv';
import { formatMinor } from '../utils/formatMoney';
import { formatDatePt, invoiceStatusMeta, invoiceStatusOptions } from '../utils/labels';

export function InvoicesPage() {
  const [status, setStatus] = useState<string>();
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const term = useDebounced(q.trim());
  const list = useQuery<InvoiceRow>('invoices_list', { status, q: term || undefined, limit: 200 });
  useRefetchOnChange(list);

  const currency = list.rows[0]?.currency ?? 'BRL';
  const metrics = useMemo(() => {
    const open = list.rows.filter((r) => ['issued', 'partial', 'draft'].includes(r.status));
    const totalMinor = list.rows.reduce((s, r) => s + Number(r.total_minor), 0);
    const overdue = list.rows.filter((r) => Number(r.overdue_minor) > 0).length;
    return { count: list.rows.length, open: open.length, totalMinor, overdue };
  }, [list.rows]);

  const overdueCount = useMemo(() => list.rows.filter((r) => Number(r.overdue_minor) > 0).length, [list.rows]);
  const displayRows = useMemo(() => {
    if (!overdueOnly) return list.rows;
    return list.rows.filter((r) => Number(r.overdue_minor) > 0);
  }, [list.rows, overdueOnly]);
  const filtered = Boolean(term || status || overdueOnly);
  const clearFilters = () => {
    setQ('');
    setStatus(undefined);
    setOverdueOnly(false);
  };

  const fallback = queryFallback(list, 'Faturas');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader
        title="Faturas"
        subtitle="Emitidas, parciais e em rascunho."
        extra={
          <>
            <Button
              icon={<DownloadOutlined />}
              disabled={!displayRows.length}
              onClick={() => {
                if (list.rows.length >= 200) toast('A lista tem o limite de 200 linhas. Refine a busca para exportar o restante.');
                void exportCsv(
                  'faturas.csv',
                  ['Número', 'Cliente', 'Status', 'Emissão', 'Total', 'Vencido', 'Moeda'],
                  displayRows.map((r) => [
                    r.number,
                    r.client_name,
                    invoiceStatusMeta(r.status).label,
                    formatDatePt(r.issued_at),
                    fromMinor(r.total_minor, r.currency),
                    Number(r.overdue_minor) > 0 ? fromMinor(Number(r.overdue_minor), r.currency) : '',
                    r.currency,
                  ]),
                );
              }}
            >
              Exportar CSV
            </Button>
            <Button icon={<ShoppingOutlined />} onClick={() => navigateApp('/importar')}>
              Gerar do pedido
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              Nova fatura
            </Button>
          </>
        }
      />
      <MetricStrip
        items={[
          { label: 'Faturas na lista', value: String(metrics.count) },
          { label: 'Em aberto / rascunho', value: String(metrics.open) },
          { label: 'Total faturado', value: formatMinor(metrics.totalMinor, currency) },
          { label: 'Com parcela vencida', value: String(metrics.overdue), emphasize: metrics.overdue ? 'danger' : 'default' },
        ]}
      />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, margin: '16px 0', alignItems: 'center' }}>
        <Input allowClear placeholder="Buscar número, cliente ou pedido" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: '1 1 200px', minWidth: 0, maxWidth: 360 }} />
        <Select allowClear placeholder="Status: todos" aria-label="Status" style={{ flex: '0 1 180px', minWidth: 140 }} value={status} onChange={setStatus} options={invoiceStatusOptions} />
        <Segmented
          style={{ flex: '1 1 auto', minWidth: 0 }}
          value={overdueOnly ? 'overdue' : 'all'}
          onChange={(v) => setOverdueOnly(v === 'overdue')}
          options={[
            { value: 'all', label: 'Todas' },
            { value: 'overdue', label: `Vencidas · ${overdueCount}` },
          ]}
        />
      </div>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        {!displayRows.length && !list.loading ? (
          filtered ? (
            <EmptyState title="Nenhuma fatura encontrada" description="Ajuste a busca ou os filtros." action={{ label: 'Limpar filtros', onClick: clearFilters }} />
          ) : (
            <EmptyState
              title="Nenhuma fatura"
              description="Emita uma fatura avulsa ou a partir de um pedido de Vendas."
              action={{ label: 'Nova fatura', onClick: () => setCreating(true) }}
              secondary={{ label: 'Importar de Vendas', onClick: () => navigateApp('/importar') }}
            />
          )
        ) : (
          <InvoiceTable rows={displayRows} loading={list.loading} />
        )}
      </Panel>
      <InvoiceForm open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
