import { Button, Popconfirm, Space } from 'antd';
import { DatabaseOutlined, DeleteOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import { useRun } from '../flutics-ui';

export function SampleDataBar() {
  const { run, busy } = useRun();
  const can = useQuery<{ admin: boolean }>('can_seed', {});
  if (can.loading) return null;
  if (can.rows[0]?.admin !== true) return <span>Somente administradores carregam ou apagam dados de demonstração.</span>;
  return (
    <Space size="small" wrap>
      <Button icon={<DatabaseOutlined />} loading={busy === 'seed_sample'} onClick={() => run('seed_sample', {}, 'Dados de exemplo carregados')}>
        Carregar dados de exemplo
      </Button>
      <Popconfirm
        title="Apagar todo o Faturamento?"
        description="Isto remove também faturas, pagamentos e clientes reais, não só os de exemplo."
        okText="Apagar tudo"
        okButtonProps={{ danger: true }}
        cancelText="Cancelar"
        onConfirm={() => run('clear_sample', {}, 'Registros apagados')}
      >
        <Button danger type="text" icon={<DeleteOutlined />} loading={busy === 'clear_sample'}>
          Apagar dados
        </Button>
      </Popconfirm>
    </Space>
  );
}
