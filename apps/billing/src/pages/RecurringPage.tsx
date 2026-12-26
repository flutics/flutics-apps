import { useMemo, useState } from 'react';
import { Button, DatePicker, Form, Input, InputNumber, Popconfirm, Select, Space, Table, Tabs, Typography } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { action, toast, useQuery } from '@flutics/sdk';
import { FormDrawer, MoneyInput, blankToNull, friendlyError, notifyChanged, queryFallback, tabular, useRefetchOnChange } from '../flutics-ui';
import { InvoiceLineItemsList, useClientOptions } from '../components/forms';
import { EmptyState, PageHeader, Panel, Pill } from '../components/ui';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { formatDatePt } from '../utils/labels';
import {
  frequencyLabel,
  isPastTemplateEnd,
  isTemplateDue,
  parseTemplateLines,
  templateRunKey,
  templateStatusLabel,
  templateTotalMinor,
  type BillTemplateRow,
  type TemplateFrequency,
  type TemplateLine,
  type TemplateStatus,
} from '../utils/recurringTemplates';

type InvoiceRow = {
  id: string;
  client_id: string;
  client_name: string;
  name: string;
  frequency: TemplateFrequency;
  next_run: string;
  due_days: number;
  lines: unknown;
  total_minor: number;
  status: TemplateStatus;
  end_date: string | null;
};

type InvoiceDrawerValues = {
  client_id: string;
  name: string;
  frequency: TemplateFrequency;
  next_run: Dayjs;
  due_days: number;
  end_date?: Dayjs | null;
  items: TemplateLine[];
};

type BillDrawerValues = {
  supplier: string;
  document?: string;
  category?: string;
  amount_minor: number;
  frequency: TemplateFrequency;
  next_due_date: Dayjs;
  end_date?: Dayjs | null;
  notes?: string;
};

const FREQUENCY_OPTIONS = [
  { value: 'monthly', label: 'Mensal' },
  { value: 'quarterly', label: 'Trimestral' },
  { value: 'yearly', label: 'Anual' },
];

export function RecurringPage() {
  const [tab, setTab] = useState('invoices');
  return (
    <Tabs
      activeKey={tab}
      onChange={setTab}
      items={[
        { key: 'invoices', label: 'Faturas recorrentes', children: <InvoiceTemplatesPanel /> },
        { key: 'bills', label: 'Contas a pagar recorrentes', children: <BillTemplatesPanel /> },
      ]}
    />
  );
}

function InvoiceTemplatesPanel() {
  const result = useQuery<InvoiceRow>('invoice_templates_list');
  useRefetchOnChange(result);
  const [drawer, setDrawer] = useState<InvoiceRow | null | 'new'>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      result.rows.map((r) => ({
        ...r,
        status: (r.status ?? 'active') as TemplateStatus,
        end_date: r.end_date ? templateRunKey(r.end_date) : null,
        due_days: Number(r.due_days),
        total_minor: Number(r.total_minor),
        lines: parseTemplateLines(r.lines),
      })),
    [result.rows],
  );

  const generateDue = async () => {
    if (busy) return;
    setBusy('due-inv');
    try {
      await action('generate_due_invoice_templates', {});
      toast('Faturas vencidas geradas');
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(null);
      notifyChanged();
    }
  };

  const generate = async (row: InvoiceRow) => {
    if (busy) return;
    setBusy(row.id);
    try {
      await action('generate_from_template', { template_id: row.id, expected_run: templateRunKey(row.next_run) });
      toast('Fatura gerada');
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(null);
      notifyChanged();
    }
  };

  const toggleStatus = async (row: InvoiceRow) => {
    if (busy) return;
    const next = row.status === 'active' ? 'paused' : 'active';
    setBusy(row.id);
    try {
      await action('set_invoice_template_status', { id: row.id, status: next });
      toast(next === 'paused' ? 'Modelo pausado' : 'Modelo retomado');
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(null);
      notifyChanged();
    }
  };

  const remove = async (id: string) => {
    if (busy) return;
    setBusy(id);
    try {
      await action('delete_invoice_template', { id });
      toast('Modelo excluído');
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(null);
      notifyChanged();
    }
  };

  const fallback = queryFallback(result, 'Recorrentes');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader
        title="Faturas recorrentes"
        extra={
          <Space wrap>
            <Button disabled={!!busy} onClick={generateDue}>
              Gerar vencidas agora
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setDrawer('new')}>
              Novo modelo
            </Button>
          </Space>
        }
      />
      <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
        Modelos ativos com data vencida geram faturas automaticamente uma vez por dia. Para gerar já, use &quot;Gerar fatura agora&quot; ou &quot;Gerar
        vencidas agora&quot;.
      </Typography.Text>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        <Table<typeof rows[number]>
          size="middle"
          pagination={false}
          dataSource={rows}
          rowKey="id"
          scroll={{ x: 900 }}
          locale={{
            emptyText: (
              <EmptyState
                title="Nenhum modelo recorrente"
                description="Crie um modelo para emitir faturas no mesmo dia de cada período."
                action={{ label: 'Novo modelo', onClick: () => setDrawer('new') }}
              />
            ),
          }}
          columns={[
            {
              title: 'Modelo',
              key: 'name',
              render: (_: unknown, r) => (
                <>
                  <div>{r.name}</div>
                  <div style={{ fontSize: 12, opacity: 0.65 }}>{r.client_name}</div>
                </>
              ),
            },
            { title: 'Periodicidade', dataIndex: 'frequency', render: (f: TemplateFrequency) => frequencyLabel(f) },
            {
              title: 'Situação',
              key: 'status',
              render: (_: unknown, r) => (
                <Pill tone={r.status === 'active' ? 'success' : 'neutral'}>{templateStatusLabel(r.status)}</Pill>
              ),
            },
            {
              title: 'Próxima geração',
              key: 'next',
              render: (_: unknown, r) => (
                <>
                  {formatDatePt(templateRunKey(r.next_run))}
                  {r.status === 'active' && isTemplateDue(r.next_run) && (
                    <>
                      {' '}
                      <Pill tone="warning">Pendente</Pill>
                    </>
                  )}
                </>
              ),
            },
            {
              title: 'Data final',
              key: 'end',
              render: (_: unknown, r) => (r.end_date ? formatDatePt(r.end_date) : '—'),
            },
            {
              title: 'Total',
              dataIndex: 'total_minor',
              align: 'right',
              onCell: () => ({ style: tabularNums }),
              render: (v: number) => formatMinor(v, 'BRL'),
            },
            {
              title: '',
              key: 'act',
              align: 'right',
              width: 340,
              render: (_: unknown, r) => (
                <Space wrap size="small">
                  <Button size="small" disabled={!!busy || r.status !== 'active'} onClick={() => toggleStatus(r)}>
                    {r.status === 'active' ? 'Pausar' : 'Retomar'}
                  </Button>
                  <Popconfirm title="Gerar fatura agora?" okText="Gerar" cancelText="Voltar" onConfirm={() => generate(r)}>
                    <Button size="small" type="primary" disabled={!!busy || r.status !== 'active'}>
                      Gerar fatura agora
                    </Button>
                  </Popconfirm>
                  <Button size="small" disabled={!!busy} onClick={() => setDrawer(r)}>
                    Editar
                  </Button>
                  <Popconfirm title={`Excluir ${r.name}?`} okText="Excluir" cancelText="Voltar" onConfirm={() => remove(r.id)}>
                    <Button size="small" danger disabled={!!busy}>
                      Excluir
                    </Button>
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </Panel>
      <InvoiceTemplateDrawer open={drawer !== null} record={drawer === 'new' ? null : drawer} onClose={() => setDrawer(null)} />
    </>
  );
}

function InvoiceTemplateDrawer({ open, record, onClose }: { open: boolean; record: InvoiceRow | null; onClose: () => void }) {
  const clients = useClientOptions(open);
  const [form] = Form.useForm<InvoiceDrawerValues>();
  const items = Form.useWatch('items', form);
  const total = templateTotalMinor(items ?? []);
  const initialValues = record
    ? {
        client_id: record.client_id,
        name: record.name,
        frequency: record.frequency,
        next_run: dayjs(templateRunKey(record.next_run)),
        due_days: record.due_days,
        end_date: record.end_date ? dayjs(record.end_date) : null,
        items: record.lines as TemplateLine[],
      }
    : { frequency: 'monthly' as const, due_days: 30, items: [{ qty: 1 }], next_run: dayjs().add(1, 'month').startOf('month') };

  return (
    <FormDrawer<InvoiceDrawerValues>
      open={open}
      onClose={onClose}
      width={560}
      title={record ? 'Editar modelo' : 'Novo modelo'}
      submitLabel={record ? 'Salvar alterações' : 'Criar modelo'}
      form={form}
      recordId={record?.id}
      initialValues={initialValues}
      onSubmit={async (v, id) => {
        const lines = v.items.map((i, n) => ({ ...blankToNull(i), line_no: n + 1 }));
        const sum = templateTotalMinor(v.items);
        if (sum <= 0) throw new Error('O total precisa ser maior que zero.');
        await action('save_invoice_template', {
          id,
          client_id: v.client_id,
          name: v.name.trim(),
          frequency: v.frequency,
          next_run: v.next_run.format('YYYY-MM-DD'),
          due_days: v.due_days,
          lines,
          expected_run: record ? templateRunKey(record.next_run) : '',
          end_date: v.end_date ? v.end_date.format('YYYY-MM-DD') : '',
        });
        notifyChanged();
        toast(record ? 'Modelo atualizado' : 'Modelo criado');
      }}
    >
      <Form.Item name="client_id" label="Cliente" rules={[{ required: true, message: 'Escolha o cliente' }]}>
        <Select showSearch optionFilterProp="label" loading={clients.loading} options={clients.options} />
      </Form.Item>
      <Form.Item name="name" label="Nome do modelo" rules={[{ required: true, whitespace: true, message: 'Informe o nome' }]}>
        <Input maxLength={120} />
      </Form.Item>
      <Form.Item name="frequency" label="Periodicidade" rules={[{ required: true }]}>
        <Select options={FREQUENCY_OPTIONS} />
      </Form.Item>
      <Form.Item name="next_run" label="Próxima geração" rules={[{ required: true }]}>
        <DatePicker format="DD/MM/YYYY" allowClear={false} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="end_date" label="Data final (opcional)">
        <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="due_days" label="Vencimento (dias após gerar)" rules={[{ required: true, type: 'number', min: 0, max: 365 }]}>
        <InputNumber min={0} max={365} precision={0} style={{ width: '100%' }} />
      </Form.Item>
      <InvoiceLineItemsList listName="items" />
      <div style={{ ...tabular, display: 'flex', justifyContent: 'space-between', fontWeight: 650, fontSize: 16 }}>
        <span>Total</span>
        <span>{formatMinor(total, 'BRL')}</span>
      </div>
    </FormDrawer>
  );
}

function BillTemplatesPanel() {
  const result = useQuery<BillTemplateRow>('bill_templates_list');
  useRefetchOnChange(result);
  const [drawer, setDrawer] = useState<BillTemplateRow | null | 'new'>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      result.rows.map((r) => ({
        ...r,
        status: (r.status ?? 'active') as TemplateStatus,
        amount_minor: Number(r.amount_minor),
        generated_count: Number(r.generated_count ?? 0),
        end_date: r.end_date ? templateRunKey(r.end_date) : null,
        next_due_date: templateRunKey(r.next_due_date),
      })),
    [result.rows],
  );

  const generateDue = async () => {
    if (busy) return;
    setBusy('due-bill');
    try {
      await action('generate_due_bill_templates', {});
      toast('Contas vencidas geradas');
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(null);
      notifyChanged();
    }
  };

  const toggleStatus = async (row: BillTemplateRow) => {
    if (busy) return;
    const next = row.status === 'active' ? 'paused' : 'active';
    setBusy(row.id);
    try {
      await action('set_bill_template_status', { id: row.id, status: next });
      toast(next === 'paused' ? 'Modelo pausado' : 'Modelo retomado');
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(null);
      notifyChanged();
    }
  };

  const remove = async (id: string) => {
    if (busy) return;
    setBusy(id);
    try {
      await action('delete_bill_template', { id });
      toast('Modelo excluído');
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(null);
      notifyChanged();
    }
  };

  const fallback = queryFallback(result, 'Recorrentes');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader
        title="Contas a pagar recorrentes"
        extra={
          <Space wrap>
            <Button disabled={!!busy} onClick={generateDue}>
              Gerar vencidas agora
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setDrawer('new')}>
              Novo modelo
            </Button>
          </Space>
        }
      />
      <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
        Modelos ativos com vencimento em atraso geram contas automaticamente (agenda diária).
      </Typography.Text>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        <Table<typeof rows[number]>
          size="middle"
          pagination={false}
          dataSource={rows}
          rowKey="id"
          scroll={{ x: 1100 }}
          locale={{
            emptyText: (
              <EmptyState
                title="Nenhum modelo de conta recorrente"
                description="Cadastre aluguel, assinaturas e outras despesas fixas."
                action={{ label: 'Novo modelo', onClick: () => setDrawer('new') }}
              />
            ),
          }}
          columns={[
            { title: 'Fornecedor', dataIndex: 'supplier' },
            { title: 'Documento', dataIndex: 'document', render: (v: string | null) => v || '—' },
            { title: 'Categoria', dataIndex: 'category', render: (v: string | null) => v || '—' },
            {
              title: 'Valor',
              dataIndex: 'amount_minor',
              align: 'right',
              onCell: () => ({ style: tabularNums }),
              render: (v: number) => formatMinor(v, 'BRL'),
            },
            { title: 'Periodicidade', dataIndex: 'frequency', render: (f: TemplateFrequency) => frequencyLabel(f) },
            {
              title: 'Situação',
              key: 'status',
              render: (_: unknown, r) => (
                <Pill tone={r.status === 'active' ? 'success' : 'neutral'}>{templateStatusLabel(r.status)}</Pill>
              ),
            },
            {
              title: 'Próximo vencimento',
              key: 'due',
              render: (_: unknown, r) => (
                <>
                  {formatDatePt(r.next_due_date)}
                  {r.status === 'active' && isTemplateDue(r.next_due_date) && !isPastTemplateEnd(r.end_date, r.next_due_date) && (
                    <>
                      {' '}
                      <Pill tone="warning">Pendente</Pill>
                    </>
                  )}
                </>
              ),
            },
            {
              title: 'Data final',
              key: 'end',
              render: (_: unknown, r) => (r.end_date ? formatDatePt(r.end_date) : '—'),
            },
            {
              title: 'Geradas',
              key: 'gen',
              render: (_: unknown, r) => (r.generated_count > 0 ? `${r.generated_count}` : '—'),
            },
            {
              title: '',
              key: 'act',
              align: 'right',
              width: 220,
              render: (_: unknown, r) => (
                <Space wrap size="small">
                  <Button size="small" disabled={!!busy} onClick={() => toggleStatus(r)}>
                    {r.status === 'active' ? 'Pausar' : 'Retomar'}
                  </Button>
                  <Button size="small" disabled={!!busy} onClick={() => setDrawer(r)}>
                    Editar
                  </Button>
                  <Popconfirm title={`Excluir ${r.supplier}?`} okText="Excluir" cancelText="Voltar" onConfirm={() => remove(r.id)}>
                    <Button size="small" danger disabled={!!busy}>
                      Excluir
                    </Button>
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </Panel>
      <BillTemplateDrawer open={drawer !== null} record={drawer === 'new' ? null : drawer} onClose={() => setDrawer(null)} />
    </>
  );
}

function BillTemplateDrawer({ open, record, onClose }: { open: boolean; record: BillTemplateRow | null; onClose: () => void }) {
  const [form] = Form.useForm<BillDrawerValues>();
  const initialValues = record
    ? {
        supplier: record.supplier,
        document: record.document ?? '',
        category: record.category ?? '',
        amount_minor: record.amount_minor,
        frequency: record.frequency,
        next_due_date: dayjs(templateRunKey(record.next_due_date)),
        end_date: record.end_date ? dayjs(record.end_date) : null,
        notes: record.notes ?? '',
      }
    : { frequency: 'monthly' as const, amount_minor: 0, next_due_date: dayjs().add(1, 'month').date(5) };

  return (
    <FormDrawer<BillDrawerValues>
      open={open}
      onClose={onClose}
      width={520}
      title={record ? 'Editar modelo' : 'Novo modelo'}
      submitLabel={record ? 'Salvar alterações' : 'Criar modelo'}
      form={form}
      recordId={record?.id}
      initialValues={initialValues}
      onSubmit={async (v, id) => {
        if (v.amount_minor < 1) throw new Error('O valor precisa ser maior que zero.');
        await action('save_bill_template', {
          id,
          supplier: v.supplier.trim(),
          document: v.document?.trim() ?? '',
          category: v.category?.trim() ?? '',
          amount_minor: v.amount_minor,
          frequency: v.frequency,
          next_due_date: v.next_due_date.format('YYYY-MM-DD'),
          end_date: v.end_date ? v.end_date.format('YYYY-MM-DD') : '',
          notes: v.notes?.trim() ?? '',
          expected_due: record ? templateRunKey(record.next_due_date) : '',
        });
        notifyChanged();
        toast(record ? 'Modelo atualizado' : 'Modelo criado');
      }}
    >
      <Form.Item name="supplier" label="Fornecedor" rules={[{ required: true, whitespace: true, message: 'Informe o fornecedor' }]}>
        <Input maxLength={240} />
      </Form.Item>
      <Form.Item name="document" label="Documento / prefixo">
        <Input maxLength={120} placeholder="Ex.: ALUGUEL" />
      </Form.Item>
      <Form.Item name="category" label="Categoria">
        <Input maxLength={80} placeholder="Ex.: Utilidades" />
      </Form.Item>
      <Form.Item name="amount_minor" label="Valor" rules={[{ required: true, type: 'number', min: 1 }]}>
        <MoneyInput currency="BRL" />
      </Form.Item>
      <Form.Item name="frequency" label="Periodicidade" rules={[{ required: true }]}>
        <Select options={FREQUENCY_OPTIONS} />
      </Form.Item>
      <Form.Item name="next_due_date" label="Próximo vencimento" rules={[{ required: true }]}>
        <DatePicker format="DD/MM/YYYY" allowClear={false} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="end_date" label="Data final (opcional)">
        <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="notes" label="Observações">
        <Input.TextArea maxLength={2000} rows={3} />
      </Form.Item>
    </FormDrawer>
  );
}