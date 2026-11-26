import { Button } from 'antd';
import { PlusOutlined, LinkOutlined } from '@ant-design/icons';
import { EmptyState, PageHeader, Panel } from '../flutics-ui';

/** Skeleton (stage 1): links de votação. */
export function LinksPage() {
  return (
    <>
      <PageHeader title="Links" subtitle="Links de votação — um por eleitor, de uso único." extra={<Button type="primary" icon={<PlusOutlined />}>Novo link</Button>} />
      <Panel padded={false}>
        <EmptyState icon={<LinkOutlined />} title="Nenhum link" description="Gere links para liberar o voto na urna." />
      </Panel>
    </>
  );
}
