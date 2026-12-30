import { t } from '../i18n';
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
      title={t('Edit activity')}
      submitLabel={t('Save changes')}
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
        toast(t('Saved activity'));
        notifyChanged();
      }}
    >
      <Form.Item name="kind" label={t('Type')} rules={[{ required: true }]}>
        <Select options={options(ACTIVITY_KIND_LABEL)} />
      </Form.Item>
      <Form.Item name="subject" label={t('Subject')} rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={240} />
      </Form.Item>
      <Form.Item name="due_at" label={t('Deadline')}>
        <DatePicker showTime={{ format: 'HH:mm', minuteStep: 15 }} format="DD/MM/YYYY HH:mm" style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="done" label={t('Completed')} valuePropName="checked">
        <Switch />
      </Form.Item>
      <Form.Item name="notes" label={t('Notes')}>
        <Input.TextArea rows={3} maxLength={4000} />
      </Form.Item>
      <Form.Item name="account_id" label={t('Company')}>
        <Select allowClear showSearch optionFilterProp="label" loading={accounts.loading} options={accounts.options} />
      </Form.Item>
      <Form.Item name="contact_id" label={t('Contact')}>
        <Select allowClear showSearch optionFilterProp="label" loading={contacts.loading} options={contacts.options} />
      </Form.Item>
      <Popconfirm
        title={t('Delete this activity?')}
        description={t('It disappears from the history and calendar.')}
        okText={t('Delete')}
        okButtonProps={{ danger: true }}
        cancelText={t('Back')}
        onConfirm={async () => {
          if (record && (await run('delete_activity', { id: record.id }, t('Deleted activity')))) onClose();
        }}
      >
        <Button danger type="text" icon={<DeleteOutlined />} loading={busy === 'delete_activity'}>
          {t('Delete activity')}
        </Button>
      </Popconfirm>
    </FormDrawer>
  );
}
