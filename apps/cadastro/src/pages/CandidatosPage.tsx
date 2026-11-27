import { Button, theme } from 'antd';
import { DeleteOutlined, EditOutlined, IdcardOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { CandidatoRow, CargoRow } from '../data/model';
import { EmptyState, PageHeader, Panel, Pill, queryFallback, useBreakpoint } from '../flutics-ui';
import { Count, Foto, Numero } from '../components/bits';
import { demo } from '../utils/demo';

function CandidatoItem({ c, vice, first }: { c: CandidatoRow; vice: boolean; first: boolean }) {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const viceBlock = vice && c.vice_nome && (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, ...(mobile ? { gridColumn: '2 / -1' } : { width: 260 }) }}>
      <Foto src={c.vice_foto_data_url} name={c.vice_nome} size={32} />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 12, color: token.colorTextSecondary }}>Vice{c.vice_partido ? ` (${c.vice_partido})` : ''}</div>
        <div style={{ fontSize: 13, fontWeight: 550 }}>{c.vice_nome}</div>
      </div>
    </div>
  );
  return (
    <div style={{ display: 'grid', gridTemplateColumns: mobile ? 'auto minmax(0, 1fr) auto' : 'auto minmax(0, 1fr) auto auto', alignItems: 'center', gap: mobile ? 12 : 20, padding: mobile ? '12px 14px' : '12px 18px', borderTop: first ? undefined : `1px solid ${token.colorBorderSecondary}` }}>
      <Foto src={c.foto_data_url} name={c.nome} size={mobile ? 40 : 48} />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 600 }}>{c.nome}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
          <Numero value={c.numero} />
          <Pill tone="neutral" dot={false}>{c.partido}</Pill>
        </div>
      </div>
      {!mobile && (viceBlock || <span />)}
      <span style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
        <Button type="text" size="small" icon={<EditOutlined />} aria-label={`Editar ${c.nome}`} onClick={demo('Editar candidato')} />
        <Button type="text" size="small" icon={<DeleteOutlined />} aria-label={`Excluir ${c.nome}`} onClick={demo('Excluir candidato')} />
      </span>
      {mobile && viceBlock}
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
              <Panel key={cargo.id} title={cargo.nome} extra={<Count n={list.length} one="candidato" many="candidatos" />} padded={false}>
                {list.map((c, i) => (
                  <CandidatoItem key={c.id} c={c} vice={cargo.possui_vice} first={!i} />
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
