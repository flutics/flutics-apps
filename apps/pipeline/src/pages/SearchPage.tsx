import { useState } from 'react';
import { Input, Tag, theme } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { EmptyState, PageHeader, Panel } from '../flutics-ui';

const KINDS = ['Tudo', 'Produtos', 'Estoque', 'Pedidos', 'Oportunidades', 'Faturas', 'Conversas', 'Empresas', 'Contatos', 'Fornecedores'];

export function SearchPage() {
  const { token } = theme.useToken();
  const [kind, setKind] = useState('Tudo');
  return (
    <>
      <PageHeader title="Busca" subtitle="Vendas, Estoque, Faturamento e Inbox em um só lugar." />
      <Panel padded={false}>
        <div style={{ padding: 16, borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
          <Input size="large" allowClear prefix={<SearchOutlined />} placeholder="Nome, código, número de pedido ou fatura" aria-label="Buscar" />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
            {KINDS.map((k) => (
              <Tag.CheckableTag key={k} checked={kind === k} onChange={() => setKind(k)} style={{ margin: 0, padding: '2px 10px', borderRadius: 99, fontSize: 13 }}>
                {k}
              </Tag.CheckableTag>
            ))}
          </div>
        </div>
        <EmptyState icon={<SearchOutlined />} title="Busque em todos os apps" description="Digite pelo menos dois caracteres para ver produtos, pedidos, faturas e conversas." />
      </Panel>
    </>
  );
}
