import { Button, Table, theme, type TableColumnsType } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined, ProfileOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { CargoRow } from '../data/model';
import { EmptyState, PageHeader, Panel, Pill, queryFallback, useBreakpoint } from '../flutics-ui';
import { demo } from '../utils/demo';

export function CargosPage() {
  const cargos = useQuery<CargoRow>('cargos', {});
  const mobile = useBreakpoint(767);
  const { token } = theme.useToken();
  const fallback = queryFallback(cargos, 'Cargos');
  if (fallback) return <>{fallback}</>;
  const rows = [...cargos.rows].sort((a, b) => a.ordem - b.ordem);

  return (
    <>
      <PageHeader title="Cargos" subtitle="Cargos em disputa, com número de dígitos e voto em legenda." extra={<Button type="primary" icon={<PlusOutlined />} onClick={demo('Novo cargo')}>Novo cargo</Button>} />
      <Panel padded={rows.length === 0}>
        {rows.length ? (
          <Table<CargoRow>
            rowKey="id"
            dataSource={rows}
            pagination={false}
            scroll={mobile ? undefined : { x: 'max-content' }}
            columns={([
              { title: 'Ordem', dataIndex: 'ordem', width: 72, align: 'center' },
              { title: 'Cargo', dataIndex: 'nome', render: (n: string, c: CargoRow) => (
                <>
                  <div style={{ fontWeight: 600 }}>{n}</div>
                  {mobile && <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>{c.digitos} dígitos, {c.possui_vice ? 'com vice' : 'sem vice'}{c.voto_em_legenda ? ', aceita legenda' : ''}</div>}
                </>
              ) },
              { title: 'Dígitos', dataIndex: 'digitos', width: 90, align: 'center' },
              { title: 'Vice', dataIndex: 'possui_vice', width: 90, align: 'center', render: (v: boolean) => (v ? <Pill tone="success" dot={false}>Sim</Pill> : <Pill tone="neutral" dot={false}>Não</Pill>) },
              { title: 'Voto em legenda', dataIndex: 'voto_em_legenda', width: 150, align: 'center', render: (v: boolean) => (v ? <Pill tone="info" dot={false}>Permitido</Pill> : <Pill tone="neutral" dot={false}>Não</Pill>) },
              { title: 'Candidatos', dataIndex: 'candidato_count', width: 110, align: 'center' },
              { title: '', key: 'act', width: 92, align: 'right', render: (_: unknown, c: CargoRow) => (
                <span style={{ whiteSpace: 'nowrap' }}>
                  <Button type="text" size="small" icon={<EditOutlined />} aria-label={`Editar ${c.nome}`} onClick={demo('Editar cargo')} />
                  <Button type="text" size="small" icon={<DeleteOutlined />} aria-label={`Excluir ${c.nome}`} onClick={demo('Excluir cargo')} />
                </span>
              ) },
            ] as TableColumnsType<CargoRow>).filter((c) => !mobile || !['ordem', 'digitos', 'possui_vice', 'voto_em_legenda', 'candidato_count'].includes(String('dataIndex' in c ? c.dataIndex : c.key)))}
          />
        ) : (
          <EmptyState icon={<ProfileOutlined />} title="Nenhum cargo" description="Cadastre os cargos da eleição para liberar candidaturas." action={{ label: 'Novo cargo', onClick: demo('Novo cargo') }} />
        )}
      </Panel>
    </>
  );
}
