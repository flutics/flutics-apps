import { useMemo, useState } from 'react';
import { Button, Input, Select, Space, Table, theme } from 'antd';
import { DownloadOutlined, PlusOutlined } from '@ant-design/icons';
import { Link, toast, useQuery } from '@flutics/sdk';
import { useRefetchOnChange } from '../flutics-ui';
import { QuoteForm } from '../components/orderForms';
import { MetricStrip } from '../components/MetricStrip';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { EmptyState, PageHeader, Panel, Pill, queryFallback, tabular } from '../components/ui';
import { daysExpired } from '../domain/quoteExpiry';
import { fromMinor } from '../flutics-ui';
import { exportCsv } from '../utils/exportCsv';
import { formatMinor } from '../utils/formatMoney';
import { QUOTE_STATUS_LABEL, QUOTE_STATUS_TONE, formatDatePt, options } from '../utils/labels';

type QuoteRow = { id: string; number: string; status: string; valid_until: string | null; total_minor: number; currency: string; account_name: string; expired: boolean };

const shownStatus = (r: QuoteRow) => (r.expired ? 'expired' : r.status);

export function QuotesPage() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const [status, setStatus] = useState<string>();
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  // "Expirado" is not stored: the server flags a sent quote past its date, so the list asks for sent and filters on the flag.
  const list = useQuery<QuoteRow>('quotes_list', { status: status === 'expired' ? 'sent' : status, limit: 200 });
  useRefetchOnChange(list);
  const term = q.trim().toLowerCase();
  const rows = list.rows.filter((r) => (!status || !['sent', 'expired'].includes(status) || shownStatus(r) === status) && (!term || `${r.number} ${r.account_name}`.toLowerCase().includes(term)));
  const kpis = useMemo(() => {
    const all = list.rows;
    const draft = all.filter((r) => r.status === 'draft').length;
    const sent = all.filter((r) => r.status === 'sent' && !r.expired).length;
    const expired = all.filter((r) => r.expired).length;
    const openValue = all.filter((r) => !['declined', 'revised'].includes(r.status)).reduce((s, r) => s + Number(r.total_minor), 0);
    return { draft, sent, expired, openValue, currency: all[0]?.currency ?? 'BRL' };
  }, [list.rows]);

  const filtered = Boolean(term || status);
  const clearFilters = () => {
    setQ('');
    setStatus(undefined);
  };

  const fallback = queryFallback(list, 'Orçamentos');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader
        title="Orçamentos"
        subtitle="Propostas enviadas ao cliente, validade e conversão em pedido."
        extra={
          <>
            <Button
              icon={<DownloadOutlined />}
              disabled={!rows.length}
              onClick={() => {
                if (list.rows.length >= 200) toast('A lista tem o limite de 200 linhas. Refine a busca para exportar o restante.');
                void exportCsv(
                  'orcamentos.csv',
                  ['Número', 'Cliente', 'Status', 'Validade', 'Total', 'Moeda'],
                  rows.map((r) => [r.number, r.account_name, QUOTE_STATUS_LABEL[shownStatus(r)] ?? r.status, formatDatePt(r.valid_until), fromMinor(r.total_minor, r.currency), r.currency]),
                );
              }}
            >
              Exportar CSV
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              Novo orçamento
            </Button>
          </>
        }
      />
      <MetricStrip
        compact={mobile}
        items={[
          { label: 'Rascunhos', value: kpis.draft },
          { label: 'Enviados', value: kpis.sent },
          { label: 'Vencidos', value: kpis.expired, emphasize: kpis.expired ? 'warning' : 'default' },
          { label: 'Valor em aberto', value: formatMinor(kpis.openValue, kpis.currency) },
        ]}
      />
      <Space wrap style={{ marginBottom: 16, width: '100%' }}>
        <Input allowClear placeholder="Buscar número ou cliente" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: mobile ? '100%' : 280 }} />
        <Select allowClear placeholder="Status: todos" aria-label="Status" style={{ width: 180 }} value={status} onChange={setStatus} options={options(QUOTE_STATUS_LABEL)} />
      </Space>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        {!rows.length && !list.loading ? (
          filtered ? (
            <EmptyState title="Nenhum orçamento encontrado" description="Ajuste a busca ou os filtros." action={{ label: 'Limpar filtros', onClick: clearFilters }} />
          ) : (
            <EmptyState title="Nenhum orçamento" description="Crie um orçamento, adicione itens e envie ao cliente." action={{ label: 'Novo orçamento', onClick: () => setCreating(true) }} />
          )
        ) : (
          <Table<QuoteRow>
            rowKey="id"
            loading={list.loading}
            dataSource={rows}
            pagination={rows.length > 25 ? { pageSize: 25, showSizeChanger: false } : false}
            scroll={{ x: 640 }}
            columns={[
              {
                title: 'Número',
                dataIndex: 'number',
                render: (n: string, r) => (
                  <Link to={`/orcamentos/${r.id}`} style={{ fontWeight: 600, color: token.colorPrimary }}>
                    {n}
                  </Link>
                ),
              },
              { title: 'Cliente', dataIndex: 'account_name' },
              {
                title: 'Status',
                dataIndex: 'status',
                render: (_: string, r) => {
                  const shown = shownStatus(r);
                  return <Pill tone={QUOTE_STATUS_TONE[shown]}>{QUOTE_STATUS_LABEL[shown] ?? shown}</Pill>;
                },
              },
              {
                title: 'Validade',
                dataIndex: 'valid_until',
                render: (d: string | null, r) => {
                  const late = r.expired;
                  return (
                    <span style={tabular}>
                      {formatDatePt(d)}
                      {late && <span style={{ display: 'block', fontSize: 12, color: token.colorWarning }}>venceu há {daysExpired(d!)} {daysExpired(d!) === 1 ? 'dia' : 'dias'}</span>}
                    </span>
                  );
                },
              },
              { title: 'Total', dataIndex: 'total_minor', align: 'right', render: (v: number, r) => <span style={tabular}>{formatMinor(v, r.currency)}</span> },
            ]}
          />
        )}
      </Panel>
      <QuoteForm open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
