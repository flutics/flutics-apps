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

  const fallback = queryFallback(detail, 'Produto');
  if (fallback) return fallback;
  if (!row) return <EmptyState title="Produto não encontrado" description="Ele pode ter sido removido." action={{ label: 'Ver produtos', onClick: () => navigateApp('/produtos') }} />;

  const status = String(row.status);
  // save_product requires code and name on every call; other omitted fields keep their value.
  const save = (field: string) => async (value: unknown) => {
    await action('save_product', { id: productId, code: row.code, name: row.name, [field]: value });
    notifyChanged();
  };
  return (
    <>
      <PageHeader
        back={{ to: '/produtos', label: 'Produtos' }}
        title={<InlineField kind="text" label="Nome" required maxLength={240} value={String(row.name)} onSave={save('name')} />}
        subtitle={
          <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Sku>{String(row.code)}</Sku>
            <InlineField kind="select" label="Situação" value={status} options={options(PRODUCT_STATUS_LABEL)} onSave={save('status')} render={(v: string) => <Pill tone={v === 'active' ? 'success' : 'neutral'}>{PRODUCT_STATUS_LABEL[v] ?? v}</Pill>} />
          </span>
        }
        extra={
          <Button icon={<EditOutlined />} onClick={() => setForm('edit')}>
            Código e vínculos
          </Button>
        }
      />
      <div style={{ display: 'grid', gap: 16 }}>
        <Panel>
          <StatGrid min={150}>
            <Field label="Preço de lista"><InlineField kind="money" label="Preço de lista" required currency={String(row.currency ?? 'BRL')} value={Number(row.list_price_minor)} onSave={save('list_price_minor')} /></Field>
            <Field label="Obtenção"><InlineField kind="select" label="Obtenção" value={String(row.make_policy)} options={options(MAKE_POLICY_LABEL)} onSave={save('make_policy')} /></Field>
            <Field label="Entrega">{String(row.make_policy) === 'make' ? (row.stocked ? 'Do estoque' : 'Sob encomenda') : '—'}</Field>
            <Field label="Família"><InlineField kind="text" label="Família" maxLength={64} value={(row.family as string | null) ?? null} onSave={save('family')} /></Field>
            <Field label="Acabamento"><InlineField kind="text" label="Acabamento" maxLength={64} value={(row.finish as string | null) ?? null} onSave={save('finish')} /></Field>
            <Field label="Prazo"><InlineField kind="number" label="Prazo" required integer suffix="dias" value={Number(row.lead_time_days)} onSave={save('lead_time_days')} /></Field>
            <Field label="Item no Estoque">{row.inventory_item_id ? <Typography.Link onClick={() => openRecordTab('inventory', 'item', String(row.inventory_item_id))}>Abrir no Estoque</Typography.Link> : 'Sem vínculo'}</Field>
          </StatGrid>
        </Panel>
        <Panel
          title={`Lista de materiais, revisão ${Number(row.bom_revision ?? 1)}`}
          padded={false}
          style={{ overflow: 'hidden' }}
          extra={
            <Button size="small" icon={<PlusOutlined />} onClick={() => setForm('bom')}>
              Adicionar componente
            </Button>
          }
        >
          <Table<BomRow>
            rowKey="id"
            pagination={false}
            loading={bom.loading}
            dataSource={bom.rows}
            scroll={{ x: 560 }}
            locale={{ emptyText: 'Nenhum componente cadastrado.' }}
            columns={[
              { title: 'Componente', key: 'item', render: (_, r) => (r.item_name ? `${r.sku} ${r.item_name}` : r.component_item_id) },
              { title: 'Por unidade', dataIndex: 'qty_per', align: 'right', render: (v, r) => <span style={tabular}>{formatQty(Number(v), r.uom)}</span> },
              { title: 'Perda', dataIndex: 'scrap_pct', align: 'right', render: (v) => <span style={tabular}>{formatQty(Number(v))}%</span> },
              { title: 'Disponível', dataIndex: 'available', align: 'right', render: (v, r) => <span style={tabular}>{formatQty(Number(v), r.uom)}</span> },
            ]}
          />
        </Panel>
      </div>
      <ProductForm open={form === 'edit'} record={row} onClose={() => setForm(null)} />
      <BomForm open={form === 'bom'} productId={productId} revision={Number(row.bom_revision ?? 1)} onClose={() => setForm(null)} />
    </>
  );
}
