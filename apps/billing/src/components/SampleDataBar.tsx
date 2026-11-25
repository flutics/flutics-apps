import { Button, Space } from 'antd';
import { DatabaseOutlined, DeleteOutlined } from '@ant-design/icons';
import { toast, useAction } from '@flutics/sdk';

export function SampleDataBar({ onDone }: { onDone?: () => void }) {
  const seed = useAction('seed_sample');
  const clear = useAction('clear_sample');
  return (
    <Space size="small" wrap>
      <Button
        size="small"
        icon={<DatabaseOutlined />}
        loading={seed.loading}
        onClick={async () => {
          await seed.run({});
          toast('Dados de exemplo carregados');
          onDone?.();
        }}
      >
        Carregar dados de exemplo
      </Button>
      <Button
        size="small"
        danger
        type="text"
        icon={<DeleteOutlined />}
        loading={clear.loading}
        onClick={async () => {
          await clear.run({});
          toast('Dados de exemplo removidos');
          onDone?.();
        }}
      >
        Limpar dados de exemplo
      </Button>
    </Space>
  );
}