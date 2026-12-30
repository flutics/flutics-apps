import { t } from '../i18n';
import { Table } from 'antd';
import { Pill, tabular } from './ui';
import { formatDateTimeShort } from '../utils/labels';

export type EmailRow = { id: string; to_email: string; status: 'queued' | 'failed'; detail: string | null; at: string; by_name: string | null };

// queued = accepted by the platform mail queue; core shows the final SMTP result only to workspace admins.
export function EmailLog({ rows }: { rows: EmailRow[] }) {
  return (
    <Table<EmailRow>
      rowKey="id"
      dataSource={rows}
      pagination={false}
      size="small"
      scroll={{ x: 480 }}
      columns={[
        { title: t('When'), dataIndex: 'at', render: (v) => <span style={tabular}>{formatDateTimeShort(v)}</span> },
        { title: t('For'), dataIndex: 'to_email' },
        { title: t('Status'), dataIndex: 'status', render: (v: string, r) => (v === 'failed' ? <span title={r.detail ?? undefined}><Pill tone="danger">Falhou{r.detail ? `: ${r.detail.slice(0, 60)}` : ''}</Pill></span> : <Pill tone="success">{t('In the submission queue')}</Pill>) },
        { title: t('By'), dataIndex: 'by_name' },
      ]}
    />
  );
}
