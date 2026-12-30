import { t } from '../i18n';
import { useMemo } from 'react';
import { Button, Space, Table, Typography } from 'antd';
import { MailOutlined, WhatsAppOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import { queryFallback, useRefetchOnChange, useRun } from '../flutics-ui';
import { MetricStrip } from '../components/MetricStrip';
import { EmptyState, PageHeader, Panel, tabular } from '../components/ui';
import { buildDunningMessage, whatsappHref } from '../utils/dunning';
import { formatMinor } from '../utils/formatMoney';
import { formatDatePt } from '../utils/labels';

type Row = {
  client_id: string;
  client_name: string;
  email: string | null;
  phone: string | null;
  invoice_id: string;
  invoice_number: string;
  installment_id: string;
  seq: number;
  due_date: string;
  amount_minor: number;
  currency: string;
  days_past: number;
};

type Company = { legal_name?: string | null; trade_name?: string | null; currency?: string; locale?: string };

export function DunningPage() {
  const overdue = useQuery<Row>('dunning_overdue', { limit: 1000 });
  const settings = useQuery<Company>('get_settings');
  const { run, busy } = useRun();
  useRefetchOnChange(overdue, settings);

  const company = settings.rows[0];
  const groups = useMemo(() => {
    const map = new Map<string, { id: string; name: string; email: string | null; phone: string | null; currency: string; items: Row[] }>();
    for (const row of overdue.rows) {
      const group = map.get(row.client_id) ?? { id: row.client_id, name: row.client_name, email: row.email, phone: row.phone, currency: row.currency, items: [] };
      group.items.push(row);
      map.set(row.client_id, group);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [overdue.rows]);

  const fallback = queryFallback(overdue, t('Billing'));
  if (fallback) return fallback;

  const totals = groups.map((g) => ({ ...g, total: g.items.reduce((sum, item) => sum + Number(item.amount_minor || 0), 0) }));
  const byCurrency = totals.reduce<Record<string, number>>((acc, g) => {
    acc[g.currency] = (acc[g.currency] ?? 0) + g.total;
    return acc;
  }, {});

  return (
    <>
      <PageHeader title={t('Billing')} />
      <MetricStrip
        items={[
          { label: t('Delinquent customers'), value: String(totals.length) },
          { label: t('Overdue installments'), value: String(overdue.rows.length) },
          ...Object.entries(byCurrency).map(([currency, total]) => ({ label: t('Overdue total ({{currency}})', { currency }), value: formatMinor(total, currency) })),
        ]}
      />
      <div style={{ display: 'grid', gap: 16, marginTop: 16 }}>
        {!overdue.loading && totals.length === 0 && <EmptyState title={t('No installments due')} description={t('Charges appear here when an installment is past due.')} />}
        {totals.map((group) => {
          const message = buildDunningMessage(group.name, group.items, company?.trade_name || company?.legal_name);
          const wa = whatsappHref(group.phone, message);
          return (
            <Panel key={group.id} title={group.name}>
              <Space wrap style={{ marginBottom: 12 }}>
                <Typography.Text type="secondary">
                  {t('{{amount}} in {{n}} installment(s)', { amount: formatMinor(group.total, group.currency), n: group.items.length })}
                </Typography.Text>
                {group.email && <Typography.Text type="secondary">{group.email}</Typography.Text>}
                {group.phone && <Typography.Text type="secondary">{group.phone}</Typography.Text>}
                {wa && (
                  <Button size="small" icon={<WhatsAppOutlined />} href={wa} target="_blank" rel="noopener">
                    WhatsApp
                  </Button>
                )}
                {group.email && (
                  <Button
                    size="small"
                    icon={<MailOutlined />}
                    loading={busy === `email-${group.id}`}
                    onClick={() =>
                      run(
                        'send_dunning_email',
                        { client_id: group.id, client_name: group.name, total: formatMinor(group.total, group.currency), count: group.items.length },
                        t('Reminder sent by email'),
                        `email-${group.id}`,
                      )
                    }
                  >
                    E-mail
                  </Button>
                )}
              </Space>
              <Table<Row>
                size="small"
                pagination={false}
                rowKey="installment_id"
                dataSource={group.items}
                scroll={{ x: 520 }}
                columns={[
                  { title: t('Invoice'), dataIndex: 'invoice_number' },
                  { title: t('Installment'), dataIndex: 'seq', width: 80 },
                  { title: t('Due date'), dataIndex: 'due_date', render: (d: string) => formatDatePt(d) },
                  { title: t('days'), dataIndex: 'days_past', align: 'right', width: 70, onCell: () => ({ style: tabular }) },
                  { title: t('Amount'), dataIndex: 'amount_minor', align: 'right', render: (v: number, r) => <span style={tabular}>{formatMinor(v, r.currency)}</span> },
                ]}
              />
              <Typography.Paragraph style={{ marginTop: 12, marginBottom: 0, whiteSpace: 'pre-wrap' }} copyable={{ text: message, tooltips: [t('Copy reminder'), t('Copied')] }}>
                <Typography.Text type="secondary">{message}</Typography.Text>
              </Typography.Paragraph>
            </Panel>
          );
        })}
      </div>
    </>
  );
}
