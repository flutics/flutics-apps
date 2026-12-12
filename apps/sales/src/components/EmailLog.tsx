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
        { title: 'Quando', dataIndex: 'at', render: (v) => <span style={tabular}>{formatDateTimeShort(v)}</span> },
        { title: 'Para', dataIndex: 'to_email' },
        { title: 'Situação', dataIndex: 'status', render: (v: string, r) => (v === 'failed' ? <Pill tone="danger">Falhou{r.detail ? `: ${r.detail}` : ''}</Pill> : <Pill tone="success">Na fila de envio</Pill>) },
        { title: 'Por', dataIndex: 'by_name' },
      ]}
    />
  );
}
