import { useState } from 'react';
import { Button, Table, Typography } from 'antd';
import { EditOutlined, PlusOutlined } from '@ant-design/icons';
import { navigateApp, useQuery } from '@flutics/sdk';
import { openRecordTab, useRefetchOnChange } from '../flutics-ui';
import { BomForm, ProductForm } from '../components/orderForms';
import { EmptyState, Field, PageHeader, Panel, Pill, Sku, StatGrid, queryFallback, tabular } from '../components/ui';
import { formatMinor } from '../utils/formatMoney';
import { MAKE_POLICY_LABEL, PRODUCT_STATUS_LABEL, formatQty } from '../utils/labels';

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
  return (
    <>
      <PageHeader
        back={{ to: '/produtos', label: 'Produtos' }}
        title={String(row.name)}
        subtitle={
          <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Sku>{String(row.code)}</Sku>
            <Pill tone={status === 'active' ? 'success' : 'neutral'}>{PRODUCT_STATUS_LABEL[status] ?? status}</Pill>
          </span>
        }
        extra={
          <Button icon={<EditOutlined />} onClick={() => setForm('edit')}>
            Editar
          </Button>
        }
      />
      <div style={{ display: 'grid', gap: 16 }}>
        <Panel>
          <StatGrid min={150}>
            <Field label="Preço de lista">{formatMinor(Number(row.list_price_minor), String(row.currency ?? 'BRL'))}</Field>
            <Field label="Obtenção">{MAKE_POLICY_LABEL[String(row.make_policy)] ?? String(row.make_policy)}</Field>
            <Field label="Família">{String(row.family ?? '—')}</Field>
            <Field label="Acabamento">{String(row.finish ?? '—')}</Field>
            <Field label="Prazo">{Number(row.lead_time_days)} dias</Field>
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
