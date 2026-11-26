import { Button, theme } from 'antd';
import { DeleteOutlined, EditOutlined, IdcardOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { CandidatoRow, CargoRow } from '../data/model';
import { EmptyState, PageHeader, Panel, Pill, queryFallback } from '../flutics-ui';
import { Foto, Numero } from '../components/bits';
import { demo } from '../utils/demo';

function CandidatoItem({ c, vice }: { c: CandidatoRow; vice: boolean }) {
  const { token } = theme.useToken();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 16px', borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
      <Numero value={c.numero} />
      <Foto src={c.foto_data_url} name={c.nome} size={40} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.nome}</div>
        <div style={{ fontSize: 12.5, color: token.colorTextSecondary, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Pill tone="neutral" dot={false}>{c.partido}</Pill>
        </div>
      </div>
      {vice && c.vice_nome && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <Foto src={c.vice_foto_data_url} name={c.vice_nome} size={32} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12, color: token.colorTextTertiary }}>Vice</div>
            <div style={{ fontSize: 13, fontWeight: 550, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.vice_nome}{c.vice_partido ? ` · ${c.vice_partido}` : ''}</div>
          </div>
        </div>
      )}
      <span style={{ flexShrink: 0 }}>
        <Button type="text" size="small" icon={<EditOutlined />} aria-label="Editar candidato" onClick={demo('Editar candidato')} />
        <Button type="text" size="small" icon={<DeleteOutlined />} aria-label="Excluir candidato" onClick={demo('Excluir candidato')} />
      </span>
    </div>
  );
}

export function CandidatosPage() {
  const cargos = useQuery<CargoRow>('cargos', {});
  const candidatos = useQuery<CandidatoRow>('candidatos', {});
  // Cards are grouped by cargo, so wait for both queries before rendering.
  const fallback = queryFallback(cargos, 'Candidatos') ?? queryFallback(candidatos, 'Candidatos');
  if (fallback) return <>{fallback}</>;
  const sortedCargos = [...cargos.rows].sort((a, b) => a.ordem - b.ordem);

  return (
    <>
      <PageHeader title="Candidatos" subtitle="Candidaturas por cargo, com número, partido e vice." extra={<Button type="primary" icon={<PlusOutlined />} onClick={demo('Novo candidato')}>Novo candidato</Button>} />
      {candidatos.rows.length ? (
        <div style={{ display: 'grid', gap: 16 }}>
          {sortedCargos.map((cargo) => {
            const list = candidatos.rows.filter((c) => c.cargo_id === cargo.id).sort((a, b) => a.numero.localeCompare(b.numero));
            if (!list.length) return null;
            return (
              <Panel key={cargo.id} title={`${cargo.nome} · ${list.length}`} padded={false}>
                {list.map((c) => (
                  <CandidatoItem key={c.id} c={c} vice={cargo.possui_vice} />
                ))}
              </Panel>
            );
          })}
        </div>
      ) : (
        <Panel>
          <EmptyState icon={<IdcardOutlined />} title="Nenhum candidato" description="As candidaturas aparecem aqui, agrupadas por cargo." action={{ label: 'Novo candidato', onClick: demo('Novo candidato') }} />
        </Panel>
      )}
    </>
  );
}
