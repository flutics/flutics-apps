import { useState } from 'react';
import { Alert, Button, Card, Col, Input, Row, Space, Tabs, Typography, theme } from 'antd';
import { EmptyState } from '../components/EmptyState';
import { InventoryTable } from '../components/InventoryTable';
import { PageHeader } from '../components/PageHeader';
import { Link, navigateApp, useAppRoute, useQuery } from '@flutics/sdk';
import { formatMinor, tabularNums } from '../utils/money';
import { DRAFT_STATUS, formatQty } from '../utils/labels';

export function SuppliersPage() {
  const { token } = theme.useToken();
  const route = useAppRoute();
  const supplierId = route.path.match(/^\/fornecedores\/([^/]+)/)?.[1];
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const list = useQuery<Record<string, unknown>>('suppliers_list', { filter, q: q || undefined });
  const detail = useQuery<Record<string, unknown>>('supplier_detail', { supplier_id: supplierId! }, { enabled: Boolean(supplierId) });
  const items = useQuery<Record<string, unknown>>('supplier_items_list', { supplier_id: supplierId! }, { enabled: Boolean(supplierId) });
  const contacts = useQuery<Record<string, unknown>>('supplier_contacts_list', { supplier_id: supplierId! }, { enabled: Boolean(supplierId) });
  const drafts = useQuery<Record<string, unknown>>('supplier_drafts', { supplier_id: supplierId! }, { enabled: Boolean(supplierId) });
  const receipts = useQuery<Record<string, unknown>>('supplier_receipts', { supplier_id: supplierId! }, { enabled: Boolean(supplierId) });

  const d = detail.rows[0];

  if (supplierId) {
    return (
      <Space direction="vertical" style={{ width: '100%' }}>
        <Button type="link" onClick={() => navigateApp('/fornecedores')} style={{ padding: 0 }}>
          ← Fornecedores
        </Button>
        {d && (
          <>
            <Typography.Title level={4}>{String(d.name)}</Typography.Title>
            <Row gutter={12}>
              {[
                { label: 'Prazo médio', value: `${d.lead_time_days ?? '—'} dias` },
                { label: 'Pedido mínimo', value: formatMinor(Number(d.min_order_minor), String(d.currency ?? 'BRL')) },
                { label: 'Avaliação', value: d.rating ?? '—' },
                { label: 'Itens', value: items.rows.length },
                { label: 'Cidade', value: d.city ?? '—' },
              ].map((k) => (
                <Col key={k.label} xs={12} md={8} lg={4}>
                  <Card size="small">
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {k.label}
                    </Typography.Text>
                    <div style={tabularNums}>{String(k.value)}</div>
                  </Card>
                </Col>
              ))}
            </Row>
            <Tabs
              items={[
                {
                  key: 'items',
                  label: 'Itens fornecidos',
                  children: (
                    <InventoryTable
                      rowKey="id"
                      dataSource={items.rows}
                      columns={[
                        { title: 'SKU', dataIndex: 'sku' },
                        { title: 'Item', dataIndex: 'name' },
                        { title: 'Preço', dataIndex: 'price_minor', align: 'right', render: (v, r) => <span style={tabularNums}>{formatMinor(Number(v), String(r.currency))}</span> },
                        { title: 'MOQ', dataIndex: 'moq', align: 'right', render: (v) => <span style={tabularNums}>{formatQty(Number(v))}</span> },
                        { title: 'Preferido', dataIndex: 'preferred', render: (p: boolean) => (p ? '★' : '—') },
                      ]}
                    />
                  ),
                },
                {
                  key: 'drafts',
                  label: 'Minutas',
                  children: (
                    <InventoryTable
                      rowKey="id"
                      dataSource={drafts.rows}
                      columns={[
                        { title: 'Nº', dataIndex: 'number', render: (n: string, r) => <Link to={`/minutas/${r.id}`}>{n}</Link> },
                        { title: 'Status', dataIndex: 'status', render: (s: string) => DRAFT_STATUS[s] ?? s },
                        { title: 'Total', dataIndex: 'total_minor', align: 'right', render: (v) => <span style={tabularNums}>{formatMinor(Number(v))}</span> },
                      ]}
                    />
                  ),
                },
                {
                  key: 'receipts',
                  label: 'Recebimentos',
                  children: (
                    <InventoryTable
                      rowKey="id"
                      dataSource={receipts.rows}
                      columns={[
                        { title: 'Movimento', dataIndex: 'number' },
                        { title: 'SKU', dataIndex: 'sku' },
                        { title: 'Qtd', dataIndex: 'qty', align: 'right', render: (v) => <span style={tabularNums}>{formatQty(Number(v))}</span> },
                        { title: 'Minuta', dataIndex: 'draft_number' },
                      ]}
                    />
                  ),
                },
                {
                  key: 'contacts',
                  label: 'Contatos',
                  children: (
                    <InventoryTable
                      rowKey="id"
                      dataSource={contacts.rows}
                      columns={[
                        { title: 'Nome', dataIndex: 'full_name' },
                        { title: 'E-mail', dataIndex: 'email' },
                        { title: 'Recebe minutas', dataIndex: 'receives_drafts', render: (v: boolean) => (v ? 'Sim' : 'Não') },
                      ]}
                    />
                  ),
                },
              ]}
            />
          </>
        )}
      </Space>
    );
  }

  return (
    <Space direction="vertical" style={{ width: '100%' }}>
      <PageHeader title="Fornecedores" extra={<Button type="primary">Novo fornecedor</Button>} />
      <Alert
        type="warning"
        showIcon
        message="Itens sem fornecedor preferido"
        description="Defina fornecedores preferidos nos detalhes do item para minutas automáticas."
        style={{ marginBottom: token.marginSM }}
      />
      <Space wrap>
        <Input.Search placeholder="Buscar fornecedor" onSearch={setQ} style={{ width: 240 }} />
        <Tabs
          size="small"
          activeKey={filter}
          onChange={setFilter}
          items={[
            { key: 'all', label: 'Todos' },
            { key: 'open_draft', label: 'Com minuta aberta' },
            { key: 'evaluating', label: 'Em avaliação' },
          ]}
        />
      </Space>
      {list.rows.length === 0 && !list.loading ? (
        <EmptyState title="Nenhum fornecedor" description="Cadastre fornecedores para gerar minutas automáticas." />
      ) : (
      <InventoryTable
        rowKey="id"
        loading={list.loading}
        dataSource={list.rows}
        columns={[
          { title: 'Fornecedor', dataIndex: 'name', render: (n: string, r) => <Link to={`/fornecedores/${r.id}`}>{n}</Link> },
          { title: 'Categoria', dataIndex: 'category' },
          { title: 'Cidade', dataIndex: 'city' },
          { title: 'Itens', dataIndex: 'item_count', align: 'right', render: (v) => <span style={tabularNums}>{v}</span> },
          { title: 'Minuta aberta', dataIndex: 'open_draft', render: (n: string | null) => n ?? '—' },
        ]}
        onRow={(r) => ({ onClick: () => navigateApp(`/fornecedores/${r.id}`), style: { cursor: 'pointer' } })}
      />
      )}
    </Space>
  );
}