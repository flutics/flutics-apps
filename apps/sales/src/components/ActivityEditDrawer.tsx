import { Button, DatePicker, Form, Input, Popconfirm, Select, Switch } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { FormDrawer, blankToNull, type SalesActivityRow } from '../flutics-ui';
import { useAccountOptions, useContactOptions } from './crmForms';
import { ACTIVITY_KIND_LABEL, options } from '../utils/labels';

type Values = { kind: SalesActivityRow['kind']; subject: string; due_at: Dayjs | null; done: boolean; account_id: string | null; contact_id: string | null };

/** Edits, reschedules or deletes a logged activity. Demo: reports the change to the page, no backend call yet. */
export function ActivityEditDrawer({
  record,
  onClose,
  onSave,
  onDelete,
}: {
  record: SalesActivityRow | null;
  onClose: () => void;
  onSave: (id: string, patch: Partial<SalesActivityRow>) => void;
  onDelete: (id: string) => void;
}) {
  const open = !!record;
  const accounts = useAccountOptions(open);
  const contacts = useContactOptions(open);
  const label = (opts: { value: string; label: string }[], id: string | null) => opts.find((o) => o.value === id)?.label ?? null;
  return (
    <FormDrawer<Values>
      open={open}
      onClose={onClose}
      recordId={record?.id}
      title="Editar atividade"
      submitLabel="Salvar alterações"
      initialValues={
        record ? { kind: record.kind, subject: record.subject, due_at: record.due_at ? dayjs(record.due_at) : null, done: !!record.done_at, account_id: record.account_id, contact_id: record.contact_id } : undefined
      }
      onSubmit={async (v, id) => {
        const c = blankToNull(v);
        onSave(id, {
          kind: v.kind,
          subject: v.subject.trim(),
          due_at: v.due_at?.toISOString() ?? null,
          done_at: v.done ? record?.done_at ?? new Date().toISOString() : null,
          account_id: (c.account_id as string | null) ?? null,
          account_name: label(accounts.options, v.account_id) ?? (v.account_id === record?.account_id ? record?.account_name ?? null : null),
          contact_id: (c.contact_id as string | null) ?? null,
          contact_name: label(contacts.options, v.contact_id) ?? (v.contact_id === record?.contact_id ? record?.contact_name ?? null : null),
        });
      }}
    >
      <Form.Item name="kind" label="Tipo" rules={[{ required: true }]}>
        <Select options={options(ACTIVITY_KIND_LABEL)} />
      </Form.Item>
      <Form.Item name="subject" label="Assunto" rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={240} />
      </Form.Item>
      <Form.Item name="due_at" label="Prazo">
        <DatePicker showTime={{ format: 'HH:mm', minuteStep: 15 }} format="DD/MM/YYYY HH:mm" style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="done" label="Concluída" valuePropName="checked">
        <Switch />
      </Form.Item>
      <Form.Item name="account_id" label="Empresa">
        <Select allowClear showSearch optionFilterProp="label" loading={accounts.loading} options={accounts.options} />
      </Form.Item>
      <Form.Item name="contact_id" label="Contato">
        <Select allowClear showSearch optionFilterProp="label" loading={contacts.loading} options={contacts.options} />
      </Form.Item>
      <Popconfirm
        title="Excluir esta atividade?"
        description="Ela some do histórico e do calendário."
        okText="Excluir"
        okButtonProps={{ danger: true }}
        cancelText="Voltar"
        onConfirm={() => {
          if (record) onDelete(record.id);
          onClose();
        }}
      >
        <Button danger type="text" icon={<DeleteOutlined />}>
          Excluir atividade
        </Button>
      </Popconfirm>
    </FormDrawer>
  );
}
