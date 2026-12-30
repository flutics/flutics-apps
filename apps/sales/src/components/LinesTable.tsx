import { t } from '../i18n';
import { useState } from 'react';
import { Button, Popconfirm, theme } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { action } from '@flutics/sdk';
import { InlineField, notifyChanged, useRun } from '../flutics-ui';
import { LineForm, type EditableLine } from './orderForms';
import { ResponsiveTable } from '../flutics-ui';
import { EmptyState, Panel, RowCard, tabular } from './ui';
import { formatMinor } from '../utils/formatMoney';
import { formatQty } from '../utils/labels';

export type DocLine = EditableLine & { product_code?: string | null; product_name?: string | null; line_total_minor?: number };

/** Items of a quote or order; editable only while the document is a draft. */
export function LinesTable<T extends DocLine>({
  kind,
  parentId,
  lines,
  loading,
  currency,
  editable,
  productLink,
  extraColumns = [],
  mobileCard,
}: {
  kind: 'quote' | 'order';
  parentId: string;
  lines: T[];
  loading: boolean;
  currency: string;
  editable: boolean;
  productLink?: (line: T, label: React.ReactNode) => React.ReactNode;
  extraColumns?: ColumnsType<T>;
  mobileCard?: (line: T) => React.ReactNode;
}) {
  const { token } = theme.useToken();
  const { run, busy } = useRun();
  const [editing, setEditing] = useState<{ record?: T } | null>(null);
  // The action requires the parent, line number, product and qty on every call; omitted optional fields keep their value.
  const saveLine = (l: T, field: 'qty' | 'unit_price_minor') => async (value: unknown) => {
    await action(kind === 'quote' ? 'save_quote_line' : 'save_order_line', { id: l.id, [`${kind}_id`]: parentId, line_no: l.line_no, product_id: l.product_id, qty: Number(l.qty), [field]: value });
    notifyChanged();
  };
  return (
    <Panel
      title={t('Items')}
      padded={false}
      style={{ overflow: 'hidden' }}
      extra={
        editable ? (
          <Button size="small" icon={<PlusOutlined />} onClick={() => setEditing({})}>
            {t('Add item')}
          </Button>
        ) : undefined
      }
    >
      {!lines.length && !loading ? (
        <EmptyState
          title={t('No items')}
          description={editable ? t('Add products and quantities.') : undefined}
          action={editable ? { label: t('Add item'), onClick: () => setEditing({}) } : undefined}
        />
      ) : (
        <ResponsiveTable<T>
          rowKey="id"
          loading={loading}
          dataSource={lines}
          pagination={false}
          scroll={{ x: 640 }}
          mobileCard={
            mobileCard ??
            ((l) => (
              <RowCard>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                  <div style={{ fontWeight: 600, minWidth: 0 }}>{l.product_name ?? l.product_code ?? '—'}</div>
                </div>
                {l.product_code && (
                  <div style={{ fontSize: 12, color: token.colorTextSecondary, marginTop: 4 }}>{l.product_code}</div>
                )}
                <div style={{ marginTop: 8, fontSize: 13, whiteSpace: 'nowrap' }}>
                  Qtd {formatQty(Number(l.qty), l.uom)} · {formatMinor(l.line_total_minor, currency)}
                </div>
              </RowCard>
            ))
          }
          columns={[
            { title: '#', dataIndex: 'line_no', width: 48 },
            {
              title: t('Product'),
              key: 'product',
              render: (_, l) => {
                const label = (
                  <>
                    <div style={{ fontWeight: 600 }}>{l.product_name ?? l.product_code ?? '—'}</div>
                    <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{[l.product_code, l.description].filter(Boolean).join(', ')}</div>
                  </>
                );
                return productLink ? productLink(l, label) : label;
              },
            },
            { title: t('Qty'), dataIndex: 'qty', align: 'right', render: (v, l) => <span style={tabular}><InlineField kind="number" label={t('Item {{n}} quantity', { n: l.line_no })} align="right" min={0.0001} required readOnly={!editable} suffix={l.uom} value={Number(v)} onSave={saveLine(l, 'qty')} /></span> },
            { title: t('Unitary'), dataIndex: 'unit_price_minor', align: 'right', render: (v, l) => <span style={tabular}><InlineField kind="money" label={t('Item {{n}} unit price', { n: l.line_no })} align="right" currency={currency} required readOnly={!editable} value={v == null ? null : Number(v)} onSave={saveLine(l, 'unit_price_minor')} /></span> },
            ...extraColumns,
            { title: 'Total', dataIndex: 'line_total_minor', align: 'right', render: (v) => <b style={tabular}>{formatMinor(v, currency)}</b> },
            ...(editable
              ? ([
                  {
                    title: '',
                    key: 'actions',
                    width: 96,
                    align: 'right',
                    render: (_, l) => (
                      <span style={{ whiteSpace: 'nowrap' }}>
                        <Button type="text" icon={<EditOutlined />} aria-label={t('Edit item {{n}}', { n: l.line_no })} onClick={() => setEditing({ record: l })} />
                        <Popconfirm
                          title={t('Remove this item?')}
                          okText={t('Remove')}
                          okButtonProps={{ danger: true }}
                          cancelText={t('Cancel')}
                          onConfirm={() => run(`delete_${kind}_line`, { line_id: l.id }, t('Item removed'), l.id)}
                        >
                          <Button type="text" danger icon={<DeleteOutlined />} loading={busy === l.id} aria-label={t('Remove item {{n}}', { n: l.line_no })} />
                        </Popconfirm>
                      </span>
                    ),
                  },
                ] as ColumnsType<T>)
              : []),
          ]}
        />
      )}
      <LineForm kind={kind} parentId={parentId} lines={lines} open={!!editing} record={editing?.record} onClose={() => setEditing(null)} />
    </Panel>
  );
}
