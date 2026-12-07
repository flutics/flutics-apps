import { Button, DatePicker, Form, Input, Popconfirm, Select, Switch } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { action, toast } from '@flutics/sdk';
import { FormDrawer, blankToNull, notifyChanged, useRun, type SalesActivityRow } from '../flutics-ui';
import { useAccountOptions, useContactOptions } from './crmForms';
import { ACTIVITY_KIND_LABEL, options } from '../utils/labels';

type Values = { kind: SalesActivityRow['kind']; subject: string; notes: string | null; due_at: Dayjs | null; done: boolean; account_id: string | null; contact_id: string | null };
export type EditableActivity = SalesActivityRow & { notes?: string | null };

/** Edits, reschedules or deletes a logged activity; the server only lets its author or a manager do so. */
export function ActivityEditDrawer({ record, onClose }: { record: EditableActivity | null; onClose: () => void }) {
  const open = !!record;
  const accounts = useAccountOptions(open);
  const contacts = useContactOptions(open);
  const { run, busy } = useRun();
  return (
    <FormDrawer<Values>
      open={open}
      onClose={onClose}
      recordId={record?.id}
      title="Editar atividade"
      submitLabel="Salvar alterações"
      initialValues={
        record
          ? { kind: record.kind, subject: record.subject, notes: record.notes ?? null, due_at: record.due_at ? dayjs(record.due_at) : null, done: !!record.done_at, account_id: record.account_id, contact_id: record.contact_id }
          : undefined
      }
      onSubmit={async (v) => {
        if (!record) return;
        await action(
          'update_activity',
          blankToNull({
            id: record.id,
            kind: v.kind,
            subject: v.subject.trim(),
            notes: v.notes,
            due_at: v.due_at?.toISOString(),
            done_at: v.done ? record.done_at ?? new Date().toISOString() : undefined,
            account_id: v.account_id,
            contact_id: v.contact_id,
          }),
        );
        toast('Atividade salva');
        notifyChanged();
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
      <Form.Item name="notes" label="Notas">
        <Input.TextArea rows={3} maxLength={4000} />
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
        onConfirm={async () => {
          if (record && (await run('delete_activity', { id: record.id }, 'Atividade excluída'))) onClose();
        }}
      >
        <Button danger type="text" icon={<DeleteOutlined />} loading={busy === 'delete_activity'}>
          Excluir atividade
        </Button>
      </Popconfirm>
    </FormDrawer>
  );
}
