import { useState } from 'react';
import { Button, Input, Select, Space, Table, theme } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { Link, useQuery } from '@flutics/sdk';
import { useRefetchOnChange } from '../flutics-ui';
import { QuoteForm } from '../components/orderForms';
import { EmptyState, PageHeader, Panel, Pill, queryFallback, tabular } from '../components/ui';
import { daysExpired } from '../domain/quoteExpiry';
import { formatMinor } from '../utils/formatMoney';
import { QUOTE_STATUS_LABEL, QUOTE_STATUS_TONE, formatDatePt, options } from '../utils/labels';

type QuoteRow = { id: string; number: string; status: string; valid_until: string | null; total_minor: number; currency: string; account_name: string; expired: boolean };

const shownStatus = (r: QuoteRow) => (r.expired ? 'expired' : r.status);

export function QuotesPage() {
  const { token } = theme.useToken();
  const [status, setStatus] = useState<string>();
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  // "Expirado" is not stored: the server flags a sent quote past its date, so the list asks for sent and filters on the flag.
  const list = useQuery<QuoteRow>('quotes_list', { status: status === 'expired' ? 'sent' : status, limit: 200 });
  useRefetchOnChange(list);
  const term = q.trim().toLowerCase();
  const rows = list.rows.filter((r) => (!status || !['sent', 'expired'].includes(status) || shownStatus(r) === status) && (!term || `${r.number} ${r.account_name}`.toLowerCase().includes(term)));

  const fallback = queryFallback(list, 'Orçamentos');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader
        title="Orçamentos"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
            Novo orçamento
          </Button>
        }
      />
      <Space wrap style={{ marginBottom: 16 }}>
        <Input allowClear placeholder="Buscar número ou cliente" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 280 }} />
        <Select allowClear placeholder="Status: todos" aria-label="Status" style={{ width: 180 }} value={status} onChange={setStatus} options={options(QUOTE_STATUS_LABEL)} />
      </Space>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        {!rows.length && !list.loading ? (
          <EmptyState title="Nenhum orçamento" description="Crie um orçamento, adicione itens e envie ao cliente." action={{ label: 'Novo orçamento', onClick: () => setCreating(true) }} />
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
