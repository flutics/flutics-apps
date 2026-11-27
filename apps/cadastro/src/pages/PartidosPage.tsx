import { Button, Table } from 'antd';
import { DeleteOutlined, EditOutlined, FlagOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { PartidoRow } from '../data/model';
import { EmptyState, PageHeader, Panel, queryFallback } from '../flutics-ui';
import { Numero } from '../components/bits';
import { demo } from '../utils/demo';

export function PartidosPage() {
  const partidos = useQuery<PartidoRow>('partidos', {});
  const fallback = queryFallback(partidos, 'Partidos');
  if (fallback) return <>{fallback}</>;
  const rows = [...partidos.rows].sort((a, b) => a.numero.localeCompare(b.numero));

  return (
    <>
      <PageHeader title="Partidos" subtitle="Siglas e números de legenda." extra={<Button type="primary" icon={<PlusOutlined />} onClick={demo('Novo partido')}>Novo partido</Button>} />
      <Panel padded={rows.length === 0}>
        {rows.length ? (
          <Table<PartidoRow>
            rowKey="id"
            dataSource={rows}
            pagination={false}
            columns={[
              { title: 'Número', dataIndex: 'numero', width: 100, render: (n: string) => <Numero value={n} /> },
              { title: 'Sigla', dataIndex: 'sigla', render: (s: string) => <span style={{ fontWeight: 600 }}>{s}</span> },
              { title: 'Candidatos', dataIndex: 'candidato_count', width: 112, align: 'center' },
              { title: '', key: 'act', width: 92, align: 'right', render: (_: unknown, r: PartidoRow) => (
                <span style={{ whiteSpace: 'nowrap' }}>
                  <Button type="text" size="small" icon={<EditOutlined />} aria-label={`Editar ${r.sigla}`} onClick={demo('Editar partido')} />
                  <Button type="text" size="small" icon={<DeleteOutlined />} aria-label={`Excluir ${r.sigla}`} onClick={demo('Excluir partido')} />
                </span>
              ) },
            ]}
          />
        ) : (
          <EmptyState icon={<FlagOutlined />} title="Nenhum partido" description="Cadastre os partidos para vincular às candidaturas." action={{ label: 'Novo partido', onClick: demo('Novo partido') }} />
        )}
      </Panel>
    </>
  );
}
