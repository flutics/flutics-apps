import { useMemo, useState } from 'react';
import { Button, DatePicker, Form, Input, InputNumber, Popconfirm, Select, Space, Table, Typography } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { action, toast, useQuery } from '@flutics/sdk';
import { FormDrawer, blankToNull, friendlyError, notifyChanged, queryFallback, tabular, useRefetchOnChange } from '../flutics-ui';
import { InvoiceLineItemsList, useClientOptions } from '../components/forms';
import { EmptyState, PageHeader, Panel, Pill } from '../components/ui';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { formatDatePt } from '../utils/labels';
import {
  frequencyLabel,
  isTemplateDue,
  parseTemplateLines,
  templateRunKey,
  templateTotalMinor,
  type TemplateFrequency,
  type TemplateLine,
} from '../utils/recurringTemplates';

type Row = {
  id: string;
  client_id: string;
  client_name: string;
  name: string;
  frequency: TemplateFrequency;
  next_run: string;
  due_days: number;
  lines: unknown;
  total_minor: number;
};

type DrawerValues = {
  client_id: string;
  name: string;
  frequency: TemplateFrequency;
  next_run: Dayjs;
  due_days: number;
  items: TemplateLine[];
};

const FREQUENCY_OPTIONS = [
  { value: 'monthly', label: 'Mensal' },
  { value: 'quarterly', label: 'Trimestral' },
  { value: 'yearly', label: 'Anual' },
];

export function RecurringPage() {
  const result = useQuery<Row>('invoice_templates_list');
  useRefetchOnChange(result);
  const [drawer, setDrawer] = useState<Row | null | 'new'>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      result.rows.map((r) => ({
        ...r,
        due_days: Number(r.due_days),
        total_minor: Number(r.total_minor),
        lines: parseTemplateLines(r.lines),
      })),
    [result.rows],
  );

  const generate = async (row: Row) => {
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
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setDrawer('new')}>
            Novo modelo
          </Button>
        }
      />
      <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
        Modelos com data vencida geram faturas automaticamente todos os dias às 6h. Para gerar já, use &quot;Gerar fatura agora&quot;.
      </Typography.Text>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        <Table<typeof rows[number]>
          size="middle"
          pagination={false}
          dataSource={rows}
          rowKey="id"
          scroll={{ x: 720 }}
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
              title: 'Próxima geração',
              key: 'next',
              render: (_: unknown, r) => (
                <>
                  {formatDatePt(templateRunKey(r.next_run))}
                  {isTemplateDue(r.next_run) && (
                    <>
                      {' '}
                      <Pill tone="warning">Pendente</Pill>
                    </>
                  )}
                </>
              ),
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
              width: 280,
              render: (_: unknown, r) => (
                <Space wrap size="small">
                  <Popconfirm title="Gerar fatura agora?" okText="Gerar" cancelText="Voltar" onConfirm={() => generate(r)}>
                    <Button size="small" type="primary" disabled={!!busy}>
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
      <TemplateDrawer open={drawer !== null} record={drawer === 'new' ? null : drawer} onClose={() => setDrawer(null)} />
    </>
  );
}

function TemplateDrawer({ open, record, onClose }: { open: boolean; record: Row | null; onClose: () => void }) {
  const clients = useClientOptions(open);
  const [form] = Form.useForm<DrawerValues>();
  const items = Form.useWatch('items', form);
  const total = templateTotalMinor(items ?? []);
  const initialValues = record
    ? {
        client_id: record.client_id,
        name: record.name,
        frequency: record.frequency,
        next_run: dayjs(templateRunKey(record.next_run)),
        due_days: record.due_days,
        items: record.lines as TemplateLine[],
      }
    : { frequency: 'monthly' as const, due_days: 30, items: [{ qty: 1 }], next_run: dayjs().add(1, 'month').startOf('month') };

  return (
    <FormDrawer<DrawerValues>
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