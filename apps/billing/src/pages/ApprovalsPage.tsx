import { useEffect, useMemo, useState } from 'react';
import { Button, Form, Input, InputNumber, Modal, Popconfirm, Segmented, Table } from 'antd';
import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { action, toast, useQuery } from '@flutics/sdk';
import { friendlyError, notifyChanged, queryFallback, useRefetchOnChange } from '../flutics-ui';
import { EmptyState, PageHeader, Panel, Pill } from '../components/ui';
import { MetricStrip } from '../components/MetricStrip';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { formatDatePt } from '../utils/labels';

type Decision = 'pending' | 'approved' | 'rejected';
type Bill = {
  id: string; supplier: string; document: string | null; category: string | null; due: string; amount_minor: number;
  status: string; approval: Decision; decision_reason: string | null; needs_approval: boolean;
};
const STATUS = {
  pending: { label: 'Aguardando', tone: 'warning' },
  approved: { label: 'Aprovada', tone: 'success' },
  rejected: { label: 'Rejeitada', tone: 'danger' },
} as const;

export function ApprovalsPage() {
  const result = useQuery<Bill>('bills_list');
  const settings = useQuery<{ bill_approval_threshold_minor: number | string }>('get_settings');
  const approverQ = useQuery<{ approver: boolean }>('can_approve_bills');
  useRefetchOnChange(result);
  useRefetchOnChange(settings);
  const canApprove = !!approverQ.rows[0]?.approver;
  const savedThreshold = Number(settings.rows[0]?.bill_approval_threshold_minor ?? 0);
  const [threshold, setThreshold] = useState(0);
  useEffect(() => setThreshold(savedThreshold), [savedThreshold]);
  const [filter, setFilter] = useState<Decision>('pending');
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<Bill | null>(null);
  const [reason, setReason] = useState('');

  // Only open bills over the threshold are in the queue; decided ones stay listed for the record.
  const bills = useMemo(
    () => result.rows
      .map((b) => ({ ...b, amount_minor: Number(b.amount_minor), due: String(b.due).slice(0, 10) }))
      .filter((b) => (b.approval === 'pending' ? b.status === 'open' && b.needs_approval : b.status === 'open' || b.status === 'paid')),
    [result.rows],
  );
  const by = (k: Decision) => bills.filter((b) => b.approval === k);
  const sum = (xs: Bill[]) => xs.reduce((s, b) => s + b.amount_minor, 0);
  const rows = useMemo(() => by(filter).sort((a, b) => a.due.localeCompare(b.due)), [bills, filter]);

  const run = async (id: string, fn: () => Promise<unknown>, done: string) => {
    if (busy) return;
    setBusy(id);
    try { await fn(); toast(done); } catch (e) { toast(friendlyError(e), 'error'); } finally { setBusy(null); notifyChanged(); }
  };

  const fallback = queryFallback(result, 'Aprovação de contas');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader title="Aprovação de contas" />
      <MetricStrip
        items={[
          { label: 'Aguardando', value: String(by('pending').length), emphasize: by('pending').length ? 'warning' : 'default' },
          { label: 'Valor aguardando', value: formatMinor(sum(by('pending'))) },
          { label: 'Aprovado', value: formatMinor(sum(by('approved'))), emphasize: 'success' },
        ]}
      />
      <Panel style={{ margin: '16px 0' }}>
        <Form layout="inline" style={{ rowGap: 12 }}>
          <Form.Item label="Limite de aprovação">
            <InputNumber
              aria-label="Limite de aprovação"
              min={0}
              step={100}
              disabled={!canApprove}
              value={threshold / 100}
              onChange={(v) => setThreshold(Math.round(Number(v ?? 0) * 100))}
              prefix="R$"
              style={{ width: 180 }}
            />
          </Form.Item>
          {canApprove && (
            <Form.Item>
              <Button disabled={threshold === savedThreshold || busy === 'threshold'} onClick={() => run('threshold', () => action('set_bill_approval_threshold', { amount_minor: threshold }), 'Limite salvo')}>
                Salvar limite
              </Button>
            </Form.Item>
          )}
        </Form>
      </Panel>
      <div style={{ marginBottom: 16 }}>
        <Segmented
          aria-label="Filtrar contas"
          value={filter}
          onChange={(v) => setFilter(v as Decision)}
          options={(Object.keys(STATUS) as Decision[]).map((k) => ({ value: k, label: `${STATUS[k].label} · ${by(k).length}` }))}
        />
      </div>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        <Table<Bill>
          size="middle"
          pagination={false}
          dataSource={rows}
          rowKey="id"
          scroll={{ x: 760 }}
          locale={{ emptyText: <EmptyState title="Nenhuma conta aqui" description="As contas desta situação aparecem aqui." /> }}
          columns={[
            { title: 'Fornecedor', dataIndex: 'supplier' },
            { title: 'Documento', dataIndex: 'document', render: (d: string | null, r) => (<><div>{d ?? '—'}</div><div style={{ fontSize: 12, opacity: 0.65 }}>{r.category ?? ''}</div></>) },
            { title: 'Vencimento', dataIndex: 'due', render: (d: string) => formatDatePt(d) },
            { title: 'Valor', dataIndex: 'amount_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => formatMinor(v) },
            {
              title: 'Situação',
              key: 'st',
              render: (_: unknown, r) => (
                <>
                  <Pill tone={STATUS[r.approval].tone}>{STATUS[r.approval].label}</Pill>
                  {r.decision_reason && <div style={{ fontSize: 12, opacity: 0.65, marginTop: 2 }}>{r.decision_reason}</div>}
                </>
              ),
            },
            {
              title: 'Ação',
              key: 'act',
              align: 'right',
              render: (_: unknown, r) =>
                r.approval !== 'pending' || !canApprove ? null : (
                  <span style={{ whiteSpace: 'nowrap' }}>
                    <Popconfirm title={`Aprovar ${formatMinor(r.amount_minor)}?`} okText="Aprovar" cancelText="Voltar" onConfirm={() => run(r.id, () => action('approve_bill', { id: r.id }), 'Conta aprovada')}>
                      <Button size="small" type="primary" icon={<CheckOutlined />} disabled={!!busy}>Aprovar</Button>
                    </Popconfirm>{' '}
                    <Button size="small" danger icon={<CloseOutlined />} disabled={!!busy} onClick={() => { setReason(''); setRejecting(r); }}>Rejeitar</Button>
                  </span>
                ),
            },
          ]}
        />
      </Panel>
      <Modal
        open={!!rejecting}
        title={rejecting ? `Rejeitar ${rejecting.document ?? rejecting.supplier}` : ''}
        okText="Rejeitar conta"
        cancelText="Voltar"
        okButtonProps={{ danger: true, disabled: !reason.trim() || !!busy }}
        onCancel={() => setRejecting(null)}
        onOk={() => { const b = rejecting; setRejecting(null); if (b) void run(b.id, () => action('reject_bill', { id: b.id, reason: reason.trim() }), 'Conta rejeitada'); }}
      >
        <Form layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item label="Motivo" required>
            <Input.TextArea rows={3} maxLength={400} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
