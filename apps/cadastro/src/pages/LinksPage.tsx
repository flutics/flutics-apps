import { Button, Dropdown, Table } from 'antd';
import { LinkOutlined, MoreOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { LinkRow } from '../data/model';
import { EmptyState, PageHeader, Panel, Pill, queryFallback } from '../flutics-ui';
import { clockTime, dateLabel } from '../utils/time';
import { demo } from '../utils/demo';

export function LinksPage() {
  const links = useQuery<LinkRow>('links', {});
  const fallback = queryFallback(links, 'Links');
  if (fallback) return <>{fallback}</>;
  const used = links.rows.filter((l) => l.used_at).length;

  return (
    <>
      <PageHeader
        title="Links"
        subtitle={`${used} de ${links.rows.length} utilizados · um link por eleitor, de uso único.`}
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={demo('Novo link')}>Novo link</Button>}
      />
      <Panel padded={links.rows.length === 0}>
        {links.rows.length ? (
          <Table<LinkRow>
            rowKey="id"
            dataSource={links.rows}
            pagination={false}
            columns={[
              { title: 'Identificação', dataIndex: 'label', render: (l: string | null) => l ?? 'Sem rótulo' },
              { title: 'Situação', key: 'status', width: 200, render: (_: unknown, r: LinkRow) => (r.used_at ? <Pill tone="neutral">Usado · {dateLabel(r.used_at)} {clockTime(r.used_at)}</Pill> : <Pill tone="success">Disponível</Pill>) },
              { title: '', key: 'act', width: 48, align: 'right', render: (_: unknown, r: LinkRow) => (
                <Dropdown
                  trigger={['click']}
                  menu={{ items: [
                    { key: 'copy', label: 'Copiar link', disabled: !!r.used_at, onClick: demo('Copiar link') },
                    { key: 'del', label: 'Excluir', danger: true, onClick: demo('Excluir link') },
                  ] }}
                >
                  <Button type="text" size="small" icon={<MoreOutlined />} aria-label="Ações do link" />
                </Dropdown>
              ) },
            ]}
          />
        ) : (
          <EmptyState icon={<LinkOutlined />} title="Nenhum link" description="Gere links para liberar o voto na urna." action={{ label: 'Novo link', onClick: demo('Novo link') }} />
        )}
      </Panel>
    </>
  );
}
