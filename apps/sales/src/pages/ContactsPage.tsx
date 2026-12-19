import { useMemo, useState } from 'react';
import { Button, Input, Space, Table, Typography, theme } from 'antd';
import { DownloadOutlined, MergeCellsOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { Link, navigateApp, toast, useQuery } from '@flutics/sdk';
import { EntityAvatar } from '../components/EntityAvatar';
import { EmptyState, PageHeader, Panel, queryFallback } from '../components/ui';
import { useDebounced, useRefetchOnChange } from '../flutics-ui';
import { ContactForm } from '../components/crmForms';
import { MetricStrip } from '../components/MetricStrip';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { exportCsv } from '../utils/exportCsv';

type ContactRow = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  instagram_handle: string | null;
  whatsapp?: string | null;
  owner_name?: string | null;
  companies_count?: number;
};

export function ContactsPage() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const term = useDebounced(q.trim());
  const list = useQuery<ContactRow>('contacts_list', { q: term || undefined, limit: 200 });
  useRefetchOnChange(list);
  const rows = list.rows;

  const kpis = useMemo(() => {
    const withEmail = rows.filter((r) => r.email).length;
    const linked = rows.filter((r) => (r.companies_count ?? 0) > 0).length;
    const withWhats = rows.filter((r) => r.whatsapp || r.phone).length;
    return { total: rows.length, withEmail, linked, withWhats };
  }, [rows]);

  const filtered = Boolean(term);
  const clearFilters = () => setQ('');

  const fallback = queryFallback(list, 'Contatos');
  if (fallback) return fallback;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader
        title="Contatos"
        subtitle="Pessoas ligadas às empresas do funil e dos pedidos."
        extra={
          <>
            <Button
              icon={<DownloadOutlined />}
              disabled={!rows.length}
              onClick={() => {
                if (rows.length >= 200) toast('A lista tem o limite de 200 linhas. Refine a busca para exportar o restante.');
                void exportCsv(
                  'contatos.csv',
                  ['Nome', 'Cargo', 'E-mail', 'Telefone', 'WhatsApp', 'Responsável', 'Empresas'],
                  rows.map((r) => [r.full_name, r.job_title, r.email, r.phone, r.whatsapp, r.owner_name, r.companies_count]),
                );
              }}
            >
              Exportar CSV
            </Button>
            <Button icon={<MergeCellsOutlined />} onClick={() => navigateApp('/duplicados')}>
              Duplicados
            </Button>
            <Button icon={<UploadOutlined />} onClick={() => navigateApp('/contatos/importar')}>
              Importar CSV
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              Novo contato
            </Button>
          </>
        }
      />

      <MetricStrip
        compact={mobile}
        items={[
          { label: 'Contatos', value: kpis.total },
          { label: 'Com e-mail', value: kpis.withEmail },
          { label: 'Com telefone', value: kpis.withWhats },
          { label: 'Vinculados a empresa', value: kpis.linked },
        ]}
      />

      <Input
        placeholder="Buscar nome ou e-mail"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        style={{ width: mobile ? '100%' : 320 }}
        allowClear
      />

      {!rows.length && !list.loading ? (
        <Panel>
          {filtered ? (
            <EmptyState title="Nenhum contato encontrado" description="Ajuste a busca ou os filtros." action={{ label: 'Limpar filtros', onClick: clearFilters }} />
          ) : (
            <EmptyState
              title="Nenhum contato"
              description="Adicione um contato ou importe um CSV."
              action={{ label: 'Novo contato', onClick: () => setCreating(true) }}
              secondary={{ label: 'Importar CSV', onClick: () => navigateApp('/contatos/importar') }}
            />
          )}
        </Panel>
      ) : (
        <Table<ContactRow>
          rowKey="id"
          loading={list.loading}
          dataSource={rows}
          pagination={{ pageSize: 10 }}
          scroll={{ x: mobile ? 900 : undefined }}
          sticky
          columns={[
            {
              title: 'Contato',
              render: (_, r) => (
                <Space align="start">
                  <EntityAvatar label={r.full_name} id={r.id} />
                  <div>
                    <Link to={`/contatos/${r.id}`}>
                      <Typography.Text strong style={{ color: token.colorPrimary }}>
                        {r.full_name}
                      </Typography.Text>
                    </Link>
                    <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                      {r.job_title ?? '—'}
                    </Typography.Text>
                  </div>
                </Space>
              ),
            },
            {
              title: 'Empresas',
              align: 'center',
              render: (_, r) => r.companies_count ?? '—',
            },
            {
              title: 'Canais',
              render: (_, r) => (
                <Space direction="vertical" size={0}>
                  {r.email ? <Typography.Text style={{ fontSize: 12 }}>{r.email}</Typography.Text> : null}
                  {r.phone ? <Typography.Text type="secondary" style={{ fontSize: 12 }}>{r.phone}</Typography.Text> : null}
                  {r.instagram_handle ? (
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {r.instagram_handle.startsWith('@') ? r.instagram_handle : `@${r.instagram_handle}`}
                    </Typography.Text>
                  ) : null}
                </Space>
              ),
            },
            {
              title: 'Responsável',
              render: (_, r) =>
                r.owner_name ? (
                  <Space size={6}>
                    <EntityAvatar label={r.owner_name} id={r.owner_name} size={26} />
                    {r.owner_name}
                  </Space>
                ) : (
                  '—'
                ),
            },
          ]}
        />
      )}
      <ContactForm open={creating} onClose={() => setCreating(false)} />
    </Space>
  );
}