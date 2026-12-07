import { useMemo, useState } from 'react';
import { Button, Form, Input, InputNumber, Modal, Popconfirm, Segmented, Select, Table } from 'antd';
import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { toast } from '@flutics/sdk';
import { EmptyState, PageHeader, Panel, Pill } from '../components/ui';
import { MetricStrip } from '../components/MetricStrip';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { formatDatePt } from '../utils/labels';
import { APPROVERS, DEFAULT_THRESHOLD_MINOR, DEMO_BILLS, type DemoBill } from '../demo/erp';

type Filter = DemoBill['status'];
const STATUS = {
  pending: { label: 'Aguardando', tone: 'warning' },
  approved: { label: 'Aprovada', tone: 'success' },
  rejected: { label: 'Rejeitada', tone: 'danger' },
} as const;

export function ApprovalsPage() {
  const [bills, setBills] = useState(DEMO_BILLS);
  const [filter, setFilter] = useState<Filter>('pending');
  const [approver, setApprover] = useState(APPROVERS[0]);
  const [threshold, setThreshold] = useState(DEFAULT_THRESHOLD_MINOR);
  const [rejecting, setRejecting] = useState<DemoBill | null>(null);
  const [reason, setReason] = useState('');

  const decide = (id: string, status: 'approved' | 'rejected', why: string | null = null) =>
    setBills((bs) => bs.map((b) => (b.id === id ? { ...b, status, decided_by: approver, reason: why } : b)));

  const pending = bills.filter((b) => b.status === 'pending');
  const rows = useMemo(() => bills.filter((b) => b.status === filter).sort((a, b) => a.due.localeCompare(b.due)), [bills, filter]);
  const sum = (xs: DemoBill[]) => xs.reduce((s, b) => s + b.amount_minor, 0);
  const above = pending.filter((b) => b.amount_minor >= threshold);

  return (
    <>
      <PageHeader title="Aprovação de contas" />
      <MetricStrip
        items={[
          { label: 'Aguardando', value: String(pending.length), emphasize: pending.length ? 'warning' : 'default' },
          { label: 'Valor aguardando', value: formatMinor(sum(pending)) },
          { label: 'Acima do limite', value: String(above.length) },
          { label: 'Aprovado', value: formatMinor(sum(bills.filter((b) => b.status === 'approved'))), emphasize: 'success' },
        ]}
      />
      <Panel style={{ margin: '16px 0' }}>
        <Form layout="inline" style={{ rowGap: 12 }}>
          <Form.Item label="Aprovador">
            <Select aria-label="Aprovador" value={approver} onChange={setApprover} options={APPROVERS.map((value) => ({ value }))} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item label="Limite de aprovação">
            <InputNumber
              aria-label="Limite de aprovação"
              min={0}
              step={100}
              value={threshold / 100}
              onChange={(v) => setThreshold(Math.round(Number(v ?? 0) * 100))}
              prefix="R$"
              style={{ width: 180 }}
            />
          </Form.Item>
        </Form>
      </Panel>
      <div style={{ marginBottom: 16 }}>
        <Segmented
          aria-label="Filtrar contas"
          value={filter}
          onChange={(v) => setFilter(v as Filter)}
          options={(Object.keys(STATUS) as Filter[]).map((k) => ({ value: k, label: `${STATUS[k].label} · ${bills.filter((b) => b.status === k).length}` }))}
        />
      </div>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        <Table<DemoBill>
          size="middle"
          pagination={false}
          dataSource={rows}
          rowKey="id"
          scroll={{ x: 820 }}
          locale={{ emptyText: <EmptyState title="Nenhuma conta aqui" description="As contas desta situação aparecem aqui." /> }}
          columns={[
            { title: 'Fornecedor', dataIndex: 'supplier' },
            { title: 'Documento', dataIndex: 'document', render: (d: string, r) => (<><div>{d}</div><div style={{ fontSize: 12, opacity: 0.65 }}>{r.category}</div></>) },
            { title: 'Lançada por', dataIndex: 'entered_by' },
            { title: 'Vencimento', dataIndex: 'due', render: (d: string) => formatDatePt(d) },
            { title: 'Valor', dataIndex: 'amount_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => formatMinor(v) },
            {
              title: 'Situação',
              key: 'st',
              render: (_: unknown, r) => (
                <>
                  <Pill tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Pill>
                  {r.decided_by && <div style={{ fontSize: 12, opacity: 0.65, marginTop: 2 }}>{r.decided_by}{r.reason ? ` · ${r.reason}` : ''}</div>}
                </>
              ),
            },
            {
              title: 'Ação',
              key: 'act',
              align: 'right',
              render: (_: unknown, r) =>
                r.status !== 'pending' ? null : r.amount_minor < threshold ? (
                  <span style={{ fontSize: 12, opacity: 0.65 }}>Abaixo do limite</span>
                ) : (
                  <span style={{ whiteSpace: 'nowrap' }}>
                    <Popconfirm title={`Aprovar ${formatMinor(r.amount_minor)} como ${approver}?`} okText="Aprovar" cancelText="Voltar" onConfirm={() => { decide(r.id, 'approved'); toast('Conta aprovada'); }}>
                      <Button size="small" type="primary" icon={<CheckOutlined />}>Aprovar</Button>
                    </Popconfirm>{' '}
                    <Button size="small" danger icon={<CloseOutlined />} onClick={() => { setReason(''); setRejecting(r); }}>Rejeitar</Button>
                  </span>
                ),
            },
          ]}
        />
      </Panel>
      <Modal
        open={!!rejecting}
        title={rejecting ? `Rejeitar ${rejecting.document}` : ''}
        okText="Rejeitar conta"
        cancelText="Voltar"
        okButtonProps={{ danger: true, disabled: !reason.trim() }}
        onCancel={() => setRejecting(null)}
        onOk={() => { if (rejecting) decide(rejecting.id, 'rejected', reason.trim()); setRejecting(null); toast('Conta rejeitada'); }}
      >
        <Form layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item label="Motivo" required>
            <Input.TextArea rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
