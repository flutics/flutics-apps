import { t } from '../i18n';
import { useEffect, useState } from 'react';
import { Empty, Input, List, Modal, Typography } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { Link, useQuery } from '@flutics/sdk';

type Hit = { kind: string; id: string; label: string; sublabel: string; route: string };

export function GlobalSearchModal({ open, onClose }: { open: boolean; onClose: () => void; mobile?: boolean }) {
  const [q, setQ] = useState('');
  const search = useQuery<Hit>('search', { q: q || ' ' }, { enabled: open });

  useEffect(() => {
    if (!open) setQ('');
  }, [open]);

  return (
    <Modal open={open} onCancel={onClose} footer={null} title={t('Search')} destroyOnHidden width={520}>
      <Input
        autoFocus
        prefix={<SearchOutlined />}
        placeholder={t('Invoices, customers, order numbers…')}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        allowClear
      />
      <List
        style={{ marginTop: 16, maxHeight: 360, overflow: 'auto' }}
        locale={{ emptyText: <Empty description={t('Type to search')} /> }}
        loading={search.loading}
        dataSource={q.trim() ? search.rows : []}
        renderItem={(item) => (
          <List.Item>
            <Link to={item.route} onClick={onClose} style={{ width: '100%' }}>
              <Typography.Text strong>{item.label}</Typography.Text>
              <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                {item.sublabel}
              </Typography.Text>
            </Link>
          </List.Item>
        )}
      />
    </Modal>
  );
}