import { Button, theme } from 'antd';
import { DeleteOutlined, PictureOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { FotoRow } from '../data/model';
import { EmptyState, PageHeader, Panel, queryFallback } from '../flutics-ui';
import { Foto } from '../components/bits';
import { demo } from '../utils/demo';

export function FotosPage() {
  const { token } = theme.useToken();
  const fotos = useQuery<FotoRow>('fotos', {});
  const fallback = queryFallback(fotos, 'Fotos');
  if (fallback) return <>{fallback}</>;

  return (
    <>
      <PageHeader title="Fotos" subtitle="Banco de fotos para as candidaturas." extra={<Button type="primary" icon={<PlusOutlined />} onClick={demo('Nova foto')}>Nova foto</Button>} />
      <Panel padded={fotos.rows.length === 0}>
        {fotos.rows.length ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(140px, 100%), 1fr))', gap: 14, padding: 16 }}>
            {fotos.rows.map((f) => (
              <div key={f.id} style={{ display: 'grid', gap: 8, justifyItems: 'center', padding: 12, border: `1px solid ${token.colorBorderSecondary}`, borderRadius: 12, background: token.colorBgContainer }}>
                <Foto src={f.data_url} name={f.nome} size={72} />
                <div style={{ fontSize: 13, fontWeight: 550, textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>{f.nome}</div>
                <Button type="text" size="small" danger icon={<DeleteOutlined />} onClick={demo('Excluir foto')} aria-label={`Excluir foto de ${f.nome}`}>Excluir</Button>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon={<PictureOutlined />} title="Nenhuma foto" description="Envie fotos para usar nas candidaturas." action={{ label: 'Nova foto', onClick: demo('Nova foto') }} />
        )}
      </Panel>
    </>
  );
}
