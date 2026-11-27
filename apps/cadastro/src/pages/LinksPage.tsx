import { Button, Dropdown, Table, theme } from 'antd';
import { CopyOutlined, LinkOutlined, MoreOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { LinkRow } from '../data/model';
import { EmptyState, PageHeader, Panel, Pill, queryFallback, tabular, useBreakpoint } from '../flutics-ui';
import { clockTime, dateLabel } from '../utils/time';
import { demo } from '../utils/demo';

// Fictional placeholder: the real URL carries the one-time token returned when the link is created.
const linkUrl = (id: string) => `https://urna.flutics.example.com/v/${id}`;

export function LinksPage() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const links = useQuery<LinkRow>('links', {});
  const fallback = queryFallback(links, 'Links');
  if (fallback) return <>{fallback}</>;
  const used = links.rows.filter((l) => l.used_at).length;
  const name = (l: LinkRow) => l.label ?? 'link sem rótulo';
  const status = (l: LinkRow) => (l.used_at ? <Pill tone="neutral">Usado · {dateLabel(l.used_at)} {clockTime(l.used_at)}</Pill> : <Pill tone="success">Disponível</Pill>);
  const copy = (l: LinkRow) => <Button type="text" size="small" icon={<CopyOutlined />} aria-label={`Copiar link de ${name(l)}`} disabled={!!l.used_at} onClick={demo('Copiar link')} />;
  const menu = (l: LinkRow) => (
    <Dropdown trigger={['click']} menu={{ items: [{ key: 'del', label: 'Excluir', danger: true, onClick: demo('Excluir link') }] }}>
      <Button type="text" size="small" icon={<MoreOutlined />} aria-label={`Ações de ${name(l)}`} />
    </Dropdown>
  );

  return (
    <>
      <PageHeader
        title="Links"
        subtitle={`${used} de ${links.rows.length} usados. Cada eleitor recebe um link de uso único.`}
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={demo('Novo link')}>Novo link</Button>}
      />
      <Panel padded={links.rows.length === 0}>
        {links.rows.length ? (
          <Table<LinkRow>
            rowKey="id"
            dataSource={links.rows}
            pagination={false}
            columns={mobile ? [
              { title: 'Link', key: 'link', render: (_, r) => (
                <>
                  <div style={{ fontWeight: 550, marginBottom: 4 }}>{r.label ?? 'Sem rótulo'}</div>
                  {status(r)}
                </>
              ) },
              { title: '', key: 'act', width: 96, align: 'right', render: (_, r) => <span style={{ whiteSpace: 'nowrap' }}>{copy(r)}{menu(r)}</span> },
            ] : [
              { title: 'Identificação', dataIndex: 'label', render: (l: string | null) => l ?? 'Sem rótulo' },
              { title: 'Link', key: 'url', render: (_, r) => (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ ...tabular, fontSize: 12.5, color: r.used_at ? token.colorTextSecondary : undefined, textDecoration: r.used_at ? 'line-through' : undefined }}>{linkUrl(r.id)}</span>
                  {copy(r)}
                </span>
              ) },
              { title: 'Situação', key: 'status', width: 220, render: (_, r) => status(r) },
              { title: '', key: 'act', width: 48, align: 'right', render: (_, r) => menu(r) },
            ]}
          />
        ) : (
          <EmptyState icon={<LinkOutlined />} title="Nenhum link" description="Gere links para liberar o voto na urna." action={{ label: 'Novo link', onClick: demo('Novo link') }} />
        )}
      </Panel>
    </>
  );
}
