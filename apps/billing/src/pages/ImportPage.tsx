import { t } from '../i18n';
import { useState } from 'react';
import { Button, Input, Table } from 'antd';
import { Link, navigateApp, useQuery } from '@flutics/sdk';
import { useDebounced, useRefetchOnChange, useRun } from '../flutics-ui';
import { EmptyState, ErrorState, PageHeader, Panel, Pill, tabular } from '../components/ui';
import { lineTotalMinor, netUnitMinor } from '../domain/aging';
import { formatMinor } from '../utils/formatMoney';

type SalesAcct = { id: string; legal_name: string; trade_name: string | null };
type OrderLine = { sales_order_line_id: string; order_id: string; order_number: string; line_no: number; order_qty: number; billed_qty: number; open_qty: number; unit_price_minor: number; line_total_minor: number };
type Order = { order_id: string; order_number: string; lines: number; open_minor: number };

export function ImportPage() {
  const [orderQ, setOrderQ] = useState('');
  const term = useDebounced(orderQ.trim());
  const accounts = useQuery<SalesAcct>('sales_accounts_import', { limit: 100 });
  const lines = useQuery<OrderLine>('sales_order_lines_import', { order_number: term || undefined, limit: 200 });
  const clients = useQuery<{ sales_account_id: string | null }>('clients_list', { limit: 200 });
  useRefetchOnChange(accounts, lines, clients);
  const { run, busy } = useRun();
  const imported = new Set(clients.rows.map((c) => c.sales_account_id));

  const orders = new Map<string, Order>();
  for (const l of lines.rows) {
    if (Number(l.open_qty) <= 0) continue;
    const o = orders.get(l.order_id) ?? { order_id: l.order_id, order_number: l.order_number, lines: 0, open_minor: 0 };
    o.lines += 1;
    o.open_minor += lineTotalMinor(Number(l.open_qty), netUnitMinor(l));
    orders.set(l.order_id, o);
  }
  const unavailable = (retry: () => unknown) => <ErrorState title={t('Unable to consult Sales')} description={t('Confirm that the Sales app is published and shared with Billing.')} onRetry={() => void retry()} />;

  return (
    <>
      <PageHeader title={t('Import from Sales')} />
      <div style={{ display: 'grid', gap: 16 }}>
        <Panel
          title={t('Orders to be invoiced')}
          padded={false}
          style={{ overflow: 'hidden' }}
          extra={<Input allowClear placeholder={t('Order number')} value={orderQ} onChange={(e) => setOrderQ(e.target.value)} style={{ width: 200 }} />}
        >
          {lines.error ? (
            unavailable(lines.refetch)
          ) : !orders.size && !lines.loading ? (
            <EmptyState title={t('Nothing to invoice')} description={t('Sales Orders with balance appear here.')} />
          ) : (
            <Table<Order>
              rowKey="order_id"
              loading={lines.loading}
              dataSource={[...orders.values()]}
              pagination={false}
              scroll={{ x: 480 }}
              columns={[
                { title: t('Order'), dataIndex: 'order_number', render: (v) => <b>{v}</b> },
                { title: t('Items with balance'), dataIndex: 'lines', align: 'right' },
                { title: t('Balance to be invoiced'), dataIndex: 'open_minor', align: 'right', render: (v) => <span style={tabular}>{formatMinor(v)}</span> },
                {
                  title: '',
                  key: 'go',
                  align: 'right',
                  render: (_, o) => (
                    <Button type="primary" size="small" onClick={() => navigateApp(`/pedidos/${o.order_id}/faturar`)}>
                      {t('Invoice')}
                    </Button>
                  ),
                },
              ]}
            />
          )}
        </Panel>
        <Panel title={t('Sales Companies')} padded={false} style={{ overflow: 'hidden' }} extra={<Link to="/clientes">{t('View customers')}</Link>}>
          {accounts.error ? (
            unavailable(accounts.refetch)
          ) : !accounts.rows.length && !accounts.loading ? (
            <EmptyState title={t('No company in Sales')} />
          ) : (
            <Table<SalesAcct>
              rowKey="id"
              loading={accounts.loading}
              dataSource={accounts.rows}
              pagination={accounts.rows.length > 10 ? { pageSize: 10, showSizeChanger: false } : false}
              scroll={{ x: 480 }}
              columns={[
                { title: t('Name'), key: 'name', render: (_, r) => r.trade_name ?? r.legal_name },
                { title: t('Legal name'), dataIndex: 'legal_name' },
                {
                  title: '',
                  key: 'import',
                  align: 'right',
                  width: 140,
                  render: (_, r) =>
                    imported.has(r.id) ? (
                      <Pill tone="success">{t('Imported')}</Pill>
                    ) : (
                      <Button size="small" loading={busy === r.id} disabled={!!busy} onClick={() => run('import_client_from_sales', { sales_account_id: r.id }, t('Imported customer'), r.id)}>
                        {t('Import')}
                      </Button>
                    ),
                },
              ]}
            />
          )}
        </Panel>
      </div>
    </>
  );
}
