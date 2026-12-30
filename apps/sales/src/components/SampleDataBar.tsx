import { t } from '../i18n';
import { Button, Popconfirm, Space } from 'antd';
import { DatabaseOutlined, DeleteOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import { useRun } from '../flutics-ui';

export function SampleDataBar() {
  const { run, busy } = useRun();
  const can = useQuery<{ admin: boolean }>('can_seed', {});
  if (can.loading) return null;
  if (can.rows[0]?.admin !== true) return <span>{t('Only administrators upload or delete demo data.')}</span>;
  return (
    <Space className="no-print" size="small" wrap>
      <Button icon={<DatabaseOutlined />} loading={busy === 'seed_sample_data'} onClick={() => run('seed_sample_data', {}, t('Sample data loaded'))}>
        {t('Load sample data')}
      </Button>
      <Popconfirm
        title={t('Delete all Sales records?')}
        description={t('This also removes real records and orders, not just example ones.')}
        okText={t('Delete all')}
        okButtonProps={{ danger: true }}
        cancelText={t('Cancel')}
        onConfirm={() => run('clear_sample_data', {}, t('Deleted records'))}
      >
        <Button danger type="text" icon={<DeleteOutlined />} loading={busy === 'clear_sample_data'}>
          {t('Erase data')}
        </Button>
      </Popconfirm>
    </Space>
  );
}
