import { Button } from 'antd';
import { PlusOutlined, PictureOutlined } from '@ant-design/icons';
import { EmptyState, PageHeader, Panel } from '../flutics-ui';

/** Skeleton (stage 1): banco de fotos. */
export function FotosPage() {
  return (
    <>
      <PageHeader title="Fotos" subtitle="Banco de fotos para as candidaturas." extra={<Button type="primary" icon={<PlusOutlined />}>Nova foto</Button>} />
      <Panel>
        <EmptyState icon={<PictureOutlined />} title="Nenhuma foto" description="Envie fotos para usar nas candidaturas." />
      </Panel>
    </>
  );
}
