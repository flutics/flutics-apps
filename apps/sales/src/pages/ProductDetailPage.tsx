import { t } from '../i18n';
import { useState } from 'react';
import { Button, Table, Typography } from 'antd';
import { EditOutlined, PlusOutlined } from '@ant-design/icons';
import { action, navigateApp, useQuery } from '@flutics/sdk';
import { InlineField, notifyChanged, openRecordTab, useRefetchOnChange } from '../flutics-ui';
import { BomForm, ProductForm } from '../components/orderForms';
import { EmptyState, Field, PageHeader, Panel, Pill, Sku, StatGrid, queryFallback, tabular } from '../components/ui';
import { MAKE_POLICY_LABEL, PRODUCT_STATUS_LABEL, formatQty, options } from '../utils/labels';

type BomRow = { id: string; component_item_id: string; sku: string | null; item_name: string | null; qty_per: number; uom: string; scrap_pct: number; available: number };

export function ProductDetailPage({ productId }: { productId: string }) {
  const detail = useQuery<Record<string, unknown>>('product_detail', { product_id: productId });
  const bom = useQuery<BomRow>('product_bom_list', { product_id: productId });
  useRefetchOnChange(detail, bom);
  const [form, setForm] = useState<'edit' | 'bom' | null>(null);
  const row = detail.rows[0];

  const fallback = queryFallback(detail, t('Product'));
  if (fallback) return fallback;
  if (!row) return <EmptyState title={t('Product not found')} description={t('It may have been removed.')} action={{ label: t('View products'), onClick: () => navigateApp('/produtos') }} />;

  const status = String(row.status);
  // save_product requires code and name on every call; other omitted fields keep their value.
  const save = (field: string) => async (value: unknown) => {
    await action('save_product', { id: productId, code: row.code, name: row.name, [field]: value });
    notifyChanged();
  };
  return (
    <>
      <PageHeader
        back={{ to: '/produtos', label: t('Products') }}
        title={<InlineField kind="text" label={t('Name')} required maxLength={240} value={String(row.name)} onSave={save('name')} />}
        subtitle={
          <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Sku>{String(row.code)}</Sku>
            <InlineField kind="select" label={t('Status')} value={status} options={options(PRODUCT_STATUS_LABEL)} onSave={save('status')} render={(v: string) => <Pill tone={v === 'active' ? 'success' : 'neutral'}>{PRODUCT_STATUS_LABEL[v] ?? v}</Pill>} />
          </span>
        }
        extra={
          <Button icon={<EditOutlined />} onClick={() => setForm('edit')}>
            {t('Code and bindings')}
          </Button>
        }
      />
      <div style={{ display: 'grid', gap: 16 }}>
        <Panel>
          <StatGrid min={150}>
            <Field label={t('List price')}><InlineField kind="money" label={t('List price')} required currency={String(row.currency ?? 'BRL')} value={Number(row.list_price_minor)} onSave={save('list_price_minor')} /></Field>
            <Field label={t('Obtaining')}><InlineField kind="select" label={t('Obtaining')} value={String(row.make_policy)} options={options(MAKE_POLICY_LABEL)} onSave={save('make_policy')} /></Field>
            <Field label={t('Delivery')}>{String(row.make_policy) === 'make' ? (row.stocked ? t('From stock') : t('To order')) : '—'}</Field>
            <Field label={t('Family')}><InlineField kind="text" label={t('Family')} maxLength={64} value={(row.family as string | null) ?? null} onSave={save('family')} /></Field>
            <Field label={t('Finish')}><InlineField kind="text" label={t('Finish')} maxLength={64} value={(row.finish as string | null) ?? null} onSave={save('finish')} /></Field>
            <Field label={t('Deadline')}><InlineField kind="number" label={t('Deadline')} required integer suffix={t('days')} value={Number(row.lead_time_days)} onSave={save('lead_time_days')} /></Field>
            <Field label={t('Item in Stock')}>{row.inventory_item_id ? <Typography.Link onClick={() => openRecordTab('inventory', 'item', String(row.inventory_item_id))}>{t('Open in Stock')}</Typography.Link> : t('No bond')}</Field>
          </StatGrid>
        </Panel>
        <Panel
          title={t('Bill of materials, revision {{n}}', { n: Number(row.bom_revision ?? 1) })}
          padded={false}
          style={{ overflow: 'hidden' }}
          extra={
            <Button size="small" icon={<PlusOutlined />} onClick={() => setForm('bom')}>
              {t('Add component')}
            </Button>
          }
        >
          <Table<BomRow>
            rowKey="id"
            pagination={false}
            loading={bom.loading}
            dataSource={bom.rows}
            scroll={{ x: 560 }}
            locale={{ emptyText: t('No components registered.') }}
            columns={[
              { title: t('Component'), key: 'item', render: (_, r) => (r.item_name ? `${r.sku} ${r.item_name}` : r.component_item_id) },
              { title: t('Per unit'), dataIndex: 'qty_per', align: 'right', render: (v, r) => <span style={tabular}>{formatQty(Number(v), r.uom)}</span> },
              { title: t('Loss'), dataIndex: 'scrap_pct', align: 'right', render: (v) => <span style={tabular}>{formatQty(Number(v))}%</span> },
              { title: t('Available'), dataIndex: 'available', align: 'right', render: (v, r) => <span style={tabular}>{formatQty(Number(v), r.uom)}</span> },
            ]}
          />
        </Panel>
      </div>
      <ProductForm open={form === 'edit'} record={row} onClose={() => setForm(null)} />
      <BomForm open={form === 'bom'} productId={productId} revision={Number(row.bom_revision ?? 1)} onClose={() => setForm(null)} />
    </>
  );
}
