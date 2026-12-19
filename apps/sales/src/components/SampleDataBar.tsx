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
    <Space className="no-print" size="small" wrap>
      <Button icon={<DatabaseOutlined />} loading={busy === 'seed_sample_data'} onClick={() => run('seed_sample_data', {}, 'Dados de exemplo carregados')}>
        Carregar dados de exemplo
      </Button>
      <Popconfirm
        title="Apagar todos os registros de Vendas?"
        description="Isto remove também os cadastros e pedidos reais, não só os de exemplo."
        okText="Apagar tudo"
        okButtonProps={{ danger: true }}
        cancelText="Cancelar"
        onConfirm={() => run('clear_sample_data', {}, 'Registros apagados')}
      >
        <Button danger type="text" icon={<DeleteOutlined />} loading={busy === 'clear_sample_data'}>
          Apagar dados
        </Button>
      </Popconfirm>
    </Space>
  );
}
