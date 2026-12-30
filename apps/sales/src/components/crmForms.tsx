import { t } from '../i18n';
import { PaymentTermSelect } from './paymentTerms';
import { useMemo, useRef, useState } from 'react';
import { Alert, Button, DatePicker, Form, Input, InputNumber, Modal, Popconfirm, Select, Switch, Table, Upload } from 'antd';
import { DeleteOutlined, UploadOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { action, navigateApp, query, toast } from '@flutics/sdk';
import { DuplicateWarning } from './DuplicateWarning';
import { FormDrawer, MoneyInput, blankToNull, friendlyError, notifyChanged, parseCsv, useOptions, useRun } from '../flutics-ui';
import {
  ACCOUNT_STATUS_LABEL,
  ACTIVITY_KIND_LABEL,
  ADDRESS_KIND_LABEL,
  CONTACT_ROLE_LABEL,
  PIPELINE_STAGES,
  PIPELINE_STAGE_LABEL,
  SEGMENT_LABEL,
  SOURCE_LABEL,
  options,
} from '../utils/labels';

type AccountOpt = { id: string; legal_name: string; trade_name: string | null };
type ContactOpt = { id: string; full_name: string };

// shortcut: pickers load the first 200 records and filter in the browser; add server search past that.
export const useAccountOptions = (on: boolean) =>
  useOptions<AccountOpt>('accounts_list', on ? { limit: 200 } : null, (a) => ({ value: a.id, label: a.trade_name || a.legal_name }));
export const useContactOptions = (on: boolean) =>
  useOptions<ContactOpt>('contacts_list', on ? { limit: 200 } : null, (c) => ({ value: c.id, label: c.full_name }));

const done = (message: string) => {
  toast(message);
  notifyChanged();
};

type Editing<T> = { open: boolean; onClose: () => void; record?: T };

export type AccountValues = {
  id?: string;
  legal_name?: string;
  trade_name?: string | null;
  status?: string;
  segment?: string;
  tax_id_type?: string;
  tax_id?: string | null;
  payment_term_id?: string | null;
  notes?: string | null;
  price_list_id?: string | null;
};
const ACCOUNT_FIELDS = ['legal_name', 'trade_name', 'status', 'segment', 'tax_id_type', 'tax_id', 'payment_term_id', 'notes', 'price_list_id'] as const;
const pick = <T extends object>(row: T | undefined, keys: readonly string[]) =>
  row && (Object.fromEntries(keys.map((k) => [k, (row as Record<string, unknown>)[k]])) as Record<string, unknown>);

export function AccountForm({ open, onClose, record }: Editing<AccountValues>) {
  const [form] = Form.useForm<AccountValues>();
  const legal = Form.useWatch('legal_name', form);
  const trade = Form.useWatch('trade_name', form);
  const taxId = Form.useWatch('tax_id', form);
  const lists = useOptions<{ id: string; name: string; status: string }>('price_lists_list', open ? {} : null, (l) => ({ value: l.id, label: l.name}));
  return (
    <FormDrawer<AccountValues>
      form={form}
      open={open}
      onClose={onClose}
      recordId={record?.id}
      title={record ? t('Edit company') : t('New company')}
      submitLabel={record ? t('Save changes') : t('Create company')}
      initialValues={(pick(record, ACCOUNT_FIELDS) as AccountValues) ?? { status: 'prospect', segment: 'other', tax_id_type: 'none' }}
      onSubmit={async (v, id) => {
        const clean = blankToNull(v);
        await action('save_account', { id, ...clean, tax_id_type: clean.tax_id ? clean.tax_id_type : 'none', allow_duplicate: true });
        done(record ? t('Updated company') : t('Company created'));
        if (!record) navigateApp(`/empresas/${id}`);
      }}
    >
      <DuplicateWarning kind="companies" enabled={open} excludeId={record?.id} values={{ legal_name: legal, trade_name: trade, tax_id: taxId }} />
      <Form.Item name="legal_name" label={t('Legal name or company name')} rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={240} autoFocus />
      </Form.Item>
      <Form.Item name="trade_name" label={t('Trade name')}>
        <Input maxLength={240} />
      </Form.Item>
      <Form.Item name="status" label={t('Status')}>
        <Select options={options(ACCOUNT_STATUS_LABEL)} />
      </Form.Item>
      <Form.Item name="segment" label={t('Segment')}>
        <Select options={options(SEGMENT_LABEL)} />
      </Form.Item>
      <Form.Item name="tax_id_type" label={t('Document type')}>
        <Select
          options={[
            { value: 'none', label: t('No document') },
            { value: 'cnpj', label: 'CNPJ' },
            { value: 'cpf', label: 'CPF' },
            { value: 'ein', label: 'EIN' },
            { value: 'vat', label: 'VAT' },
            { value: 'other', label: t('Other') },
          ]}
        />
      </Form.Item>
      <Form.Item
        name="tax_id"
        label={t('Document number')}
        dependencies={['tax_id_type']}
        rules={[
          ({ getFieldValue }) => ({
            validator: (_, v) => (v && getFieldValue('tax_id_type') === 'none' ? Promise.reject(new Error(t('Choose the type of document'))) : Promise.resolve()),
          }),
        ]}
      >
        <Input maxLength={32} />
      </Form.Item>
      <Form.Item name="price_list_id" label={t('Price table')} normalize={(v) => v ?? null} extra={t('This company\'s quotes use list prices; what it doesn\'t list follows the list price.')}>
        <Select allowClear loading={lists.loading} options={lists.rows.filter((l) => l.status === 'active' || l.id === record?.price_list_id).map((l) => ({ value: l.id, label: l.status === 'active' ? l.name : t('{{name}} (archived)', { name: l.name }) }))} placeholder={t('List price')} />
      </Form.Item>
      <PaymentTermSelect open={open} label={t('Standard payment terms')} />
      <Form.Item name="notes" label={t('Notes')}>
        <Input.TextArea rows={3} maxLength={4000} />
      </Form.Item>
    </FormDrawer>
  );
}

export type ContactValues = {
  id?: string;
  full_name?: string;
  job_title?: string | null;
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  instagram_handle?: string | null;
  marketing_opt_in?: boolean;
  account_id?: string;
};

export function ContactForm({ open, onClose }: Omit<Editing<ContactValues>, 'record'>) {
  const accounts = useAccountOptions(open);
  const linkId = useMemo(() => crypto.randomUUID(), [open]);
  const [form] = Form.useForm<ContactValues>();
  const name = Form.useWatch('full_name', form);
  const email = Form.useWatch('email', form);
  const phone = Form.useWatch('phone', form);
  const whatsapp = Form.useWatch('whatsapp', form);
  return (
    <FormDrawer<ContactValues>
      form={form}
      open={open}
      onClose={onClose}
      title={t('New contact')}
      submitLabel={t('Create contact')}
      initialValues={{ marketing_opt_in: false }}
      onSubmit={async ({ account_id, ...v }, id) => {
        const clean = blankToNull(v);
        if (typeof clean.instagram_handle === 'string') clean.instagram_handle = clean.instagram_handle.replace(/^@+/, '') || null;
        await action('save_contact', { id, ...clean, allow_duplicate: true });
        if (account_id) await action('link_contact', { id: linkId, account_id, contact_id: id, role: 'other' });
        done(t('Contact created'));
        navigateApp(`/contatos/${id}`);
      }}
    >
      <DuplicateWarning kind="contacts" enabled={open} values={{ name, email, phone, whatsapp }} />
      <Form.Item name="full_name" label={t('Full name')} rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={200} autoFocus />
      </Form.Item>
      <Form.Item name="account_id" label={t('Company')}>
        <Select allowClear showSearch optionFilterProp="label" loading={accounts.loading} options={accounts.options} />
      </Form.Item>
      <Form.Item name="job_title" label={t('Job title')}>
        <Input maxLength={120} />
      </Form.Item>
      <Form.Item name="email" label="E-mail" rules={[{ type: 'email' }]}>
        <Input maxLength={320} inputMode="email" />
      </Form.Item>
      <Form.Item name="phone" label={t('Phone')}>
        <Input maxLength={40} inputMode="tel" />
      </Form.Item>
      <Form.Item name="whatsapp" label="WhatsApp">
        <Input maxLength={40} inputMode="tel" />
      </Form.Item>
      <Form.Item name="instagram_handle" label="Instagram">
        <Input maxLength={64} prefix="@" />
      </Form.Item>
      <Form.Item name="marketing_opt_in" label={t('Agree to receive communications')} valuePropName="checked">
        <Switch />
      </Form.Item>
    </FormDrawer>
  );
}

export type OpportunityValues = {
  id?: string;
  title?: string;
  account_id?: string | null;
  contact_id?: string | null;
  stage?: string;
  value_minor?: number | null;
  probability?: number;
  expected_close?: Dayjs | null;
  source?: string;
};

export function OpportunityForm({ open, onClose, record, accountId, contactId }: Editing<Record<string, unknown>> & { accountId?: string; contactId?: string }) {
  const accounts = useAccountOptions(open);
  const contacts = useContactOptions(open);
  const { run, busy } = useRun();
  const [form] = Form.useForm<OpportunityValues>();
  // Picking a contact fills the company unless the user chose one; a company we filled follows the contact. The server does the same on save.
  const filled = useRef<{ contact?: string; account?: string }>({});
  const fillCompany = async (id?: string) => {
    const current = form.getFieldValue('account_id');
    if (current && current !== filled.current.account) return;
    filled.current = { contact: id };
    if (current) form.setFieldValue('account_id', undefined);
    if (!id) return;
    try {
      const link = (await query<{ account_id: string }>('account_contacts', { contact_id: id })).rows[0];
      // A newer contact pick or a manual company choice wins over this late answer.
      if (link && filled.current.contact === id && !form.getFieldValue('account_id')) {
        form.setFieldValue('account_id', link.account_id);
        filled.current.account = link.account_id;
      }
    } catch {
      /* prefill is a convenience; the server fills the company on save */
    }
  };
  const initial: OpportunityValues = record
    ? {
        ...(pick(record, ['title', 'account_id', 'contact_id', 'stage', 'probability', 'source']) as OpportunityValues),
        value_minor: Number(record.value_minor ?? 0),
        expected_close: record.expected_close ? dayjs(String(record.expected_close)) : null,
      }
    : { stage: 'lead', probability: 25, source: 'other', account_id: accountId, contact_id: contactId };
  return (
    <FormDrawer<OpportunityValues>
      form={form}
      open={open}
      onClose={onClose}
      recordId={record?.id as string | undefined}
      title={record ? t('Edit opportunity') : t('New opportunity')}
      submitLabel={record ? t('Save changes') : t('Create opportunity')}
      initialValues={initial}
      onSubmit={async (v, id) => {
        await action('save_opportunity', {
          id,
          ...blankToNull({ ...v, expected_close: v.expected_close?.format('YYYY-MM-DD') }),
          value_minor: v.value_minor ?? 0,
        });
        done(record ? t('Updated opportunity') : t('Opportunity created'));
      }}
    >
      <Form.Item name="title" label={t('Title')} rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={240} autoFocus placeholder={t('Hotel lobby')} />
      </Form.Item>
      <Form.Item name="account_id" label={t('Company')}>
        <Select allowClear showSearch optionFilterProp="label" loading={accounts.loading} options={accounts.options} />
      </Form.Item>
      <Form.Item name="contact_id" label={t('Contact')}>
        <Select allowClear onChange={(v) => !record && void fillCompany(v)} showSearch optionFilterProp="label" loading={contacts.loading} options={contacts.options} />
      </Form.Item>
      <Form.Item name="value_minor" label={t('Estimated value')}>
        <MoneyInput />
      </Form.Item>
      {/* Perdida is disabled here: a loss needs a reason, asked by the pipeline. */}
      <Form.Item name="stage" label={t('Stage')}>
        <Select options={PIPELINE_STAGES.map((s) => ({ value: s, label: PIPELINE_STAGE_LABEL[s], disabled: s === 'lost' }))} />
      </Form.Item>
      <Form.Item name="probability" label={t('Probability')}>
        <InputNumber min={0} max={100} precision={0} suffix="%" style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="expected_close" label={t('Expected closure')}>
        <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="source" label={t('Source')}>
        <Select options={options(SOURCE_LABEL)} />
      </Form.Item>
      {record && (
        <Popconfirm
          title={t('Delete this opportunity?')}
          description={t('Her activities will be removed; linked leads are left without opportunities.')}
          okText={t('Delete')}
          okButtonProps={{ danger: true }}
          cancelText={t('Back')}
          onConfirm={async () => {
            if (record && (await run('delete_opportunity', { id: record.id }, t('Opportunity excluded')))) {
              onClose();
              navigateApp('/pipeline');
            }
          }}
        >
          <Button danger type="text" icon={<DeleteOutlined />} loading={busy === 'delete_opportunity'}>
            {t('Delete opportunity')}
          </Button>
        </Popconfirm>
      )}
    </FormDrawer>
  );
}

type ActivityValues = { kind: string; subject: string; notes?: string; due_at?: Dayjs | null; account_id?: string; contact_id?: string };

export function ActivityForm({ open, onClose, accountId, contactId }: { open: boolean; onClose: () => void; accountId?: string; contactId?: string }) {
  const accounts = useAccountOptions(open);
  const contacts = useContactOptions(open);
  return (
    <FormDrawer<ActivityValues>
      open={open}
      onClose={onClose}
      title={t('New activity')}
      submitLabel={t('Create activity')}
      initialValues={{ kind: 'task', account_id: accountId, contact_id: contactId }}
      onSubmit={async (v) => {
        await action('log_activity', blankToNull({ ...v, due_at: v.due_at?.toISOString() }));
        done(t('Activity created'));
      }}
    >
      <Form.Item name="kind" label={t('Type')} rules={[{ required: true }]}>
        <Select options={options(ACTIVITY_KIND_LABEL)} />
      </Form.Item>
      <Form.Item name="subject" label={t('Subject')} rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={240} autoFocus />
      </Form.Item>
      <Form.Item name="due_at" label={t('Deadline')}>
        <DatePicker showTime={{ format: 'HH:mm', minuteStep: 15 }} format="DD/MM/YYYY HH:mm" style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="account_id" label={t('Company')}>
        <Select allowClear showSearch optionFilterProp="label" loading={accounts.loading} options={accounts.options} />
      </Form.Item>
      <Form.Item name="contact_id" label={t('Contact')}>
        <Select allowClear showSearch optionFilterProp="label" loading={contacts.loading} options={contacts.options} />
      </Form.Item>
      <Form.Item name="notes" label={t('Notes')}>
        <Input.TextArea rows={4} maxLength={4000} />
      </Form.Item>
    </FormDrawer>
  );
}

type LinkValues = { account_id: string; contact_id: string; role: string; is_primary: boolean };

/** Links a contact and a company; whichever side the page already knows is fixed. */
export function LinkContactForm({ open, onClose, accountId, contactId }: { open: boolean; onClose: () => void; accountId?: string; contactId?: string }) {
  const accounts = useAccountOptions(open && !accountId);
  const contacts = useContactOptions(open && !contactId);
  return (
    <FormDrawer<LinkValues>
      open={open}
      onClose={onClose}
      title={contactId ? t('Link company') : t('Link contact')}
      submitLabel={t('Link')}
      initialValues={{ account_id: accountId, contact_id: contactId, role: 'buyer', is_primary: false }}
      onSubmit={async (v, id) => {
        await action('link_contact', { ...v, id, account_id: accountId ?? v.account_id, contact_id: contactId ?? v.contact_id });
        done(t('Link created'));
      }}
    >
      {!accountId && (
        <Form.Item name="account_id" label={t('Company')} rules={[{ required: true, message: t('Choose the company') }]}>
          <Select showSearch optionFilterProp="label" loading={accounts.loading} options={accounts.options} />
        </Form.Item>
      )}
      {!contactId && (
        <Form.Item name="contact_id" label={t('Contact')} rules={[{ required: true, message: t('Choose contact') }]}>
          <Select showSearch optionFilterProp="label" loading={contacts.loading} options={contacts.options} />
        </Form.Item>
      )}
      <Form.Item name="role" label={t('Role')}>
        <Select options={options(CONTACT_ROLE_LABEL)} />
      </Form.Item>
      <Form.Item name="is_primary" label={t('Main contact')} valuePropName="checked">
        <Switch />
      </Form.Item>
    </FormDrawer>
  );
}

export function AddressForm({ open, onClose, accountId, record }: Editing<Record<string, unknown>> & { accountId: string }) {
  return (
    <FormDrawer<Record<string, unknown>>
      open={open}
      onClose={onClose}
      recordId={record?.id as string | undefined}
      title={record ? t('Edit address') : t('New address')}
      submitLabel={t('Save address')}
      initialValues={pick(record, ['kind', 'line1', 'line2', 'city', 'region', 'postal_code', 'is_default']) ?? { kind: 'shipping', is_default: false }}
      onSubmit={async (v, id) => {
        await action('save_address', { id, account_id: accountId, ...blankToNull(v) });
        done(t('Saved address'));
      }}
    >
      <Form.Item name="kind" label={t('Type')}>
        <Select options={options(ADDRESS_KIND_LABEL)} />
      </Form.Item>
      <Form.Item name="line1" label={t('Street and number')} rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={240} />
      </Form.Item>
      <Form.Item name="line2" label={t('Complement')}>
        <Input maxLength={240} />
      </Form.Item>
      <Form.Item name="city" label={t('City')} rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={120} />
      </Form.Item>
      <Form.Item name="region" label={t('State')}>
        <Input maxLength={64} />
      </Form.Item>
      <Form.Item name="postal_code" label={t('Postal code')}>
        <Input maxLength={16} />
      </Form.Item>
      <Form.Item name="is_default" label={t('Default address')} valuePropName="checked">
        <Switch />
      </Form.Item>
    </FormDrawer>
  );
}

const IMPORT_LIMIT = 200;
type ImportRow = { id: string; legal_name: string; trade_name: string; tax_id_type: string; tax_id: string; payment_terms: string };

export function toImportRows(text: string): ImportRow[] {
  return parseCsv(text)
    .map((r) => {
      const get = (...keys: string[]) => keys.map((k) => r[k]).find(Boolean) ?? '';
      const taxId = get('cnpj', 'cpf', 'documento');
      return {
        id: crypto.randomUUID(),
        legal_name: get('razão social', 'razao social', t('Legal name'), 'nome', 'legal_name').slice(0, 240),
        trade_name: get('nome fantasia', t('Trade name'), 'fantasia', 'trade_name').slice(0, 240),
        tax_id_type: !taxId ? 'none' : r.cpf ? 'cpf' : taxId.replace(/\D/g, '').length === 14 ? 'cnpj' : 'other',
        tax_id: taxId.slice(0, 32),
        payment_terms: get('condições de pagamento', 'condicoes de pagamento', t('Payment terms'), 'pagamento', 'payment_terms').slice(0, 120),
      };
    })
    .filter((r) => r.legal_name);
}

export function AccountImport({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [failures, setFailures] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const close = () => {
    setRows([]);
    setFailures([]);
    onClose();
  };
  const run = async () => {
    setBusy(true);
    const failed: ImportRow[] = [];
    const messages: string[] = [];
    for (const row of rows) {
      try {
        const { id, ...values } = row;
        await action('save_account', { id, ...blankToNull(values), allow_duplicate: true });
      } catch (err) {
        failed.push(row);
        messages.push(`${row.legal_name}: ${friendlyError(err)}`);
      }
    }
    setBusy(false);
    notifyChanged();
    const ok = rows.length - failed.length;
    if (ok) toast(`${ok} ${ok === 1 ? t('imported company') : t('imported companies')}`);
    // Failed rows stay so they can be retried with the same ids.
    setRows(failed);
    setFailures(messages);
    if (!failed.length) close();
  };
  return (
    <Modal
      open={open}
      title={t('Import companies from CSV')}
      onCancel={busy ? undefined : close}
      okText={rows.length ? t('Import {{n}}', { n: rows.length }) : t('Import')}
      cancelText={t('Close')}
      okButtonProps={{ disabled: !rows.length, loading: busy }}
      onOk={run}
      width={640}
      destroyOnHidden
    >
      <p>
        {t('Accepted columns:')} <b>{t('name')}</b> {t('or')} <b>{t('legal name')}</b> {t('(required), trade name, CNPJ, CPF, payment terms. Up to {{n}} rows at a time.', { n: IMPORT_LIMIT })}
      </p>
      <Upload
        accept=".csv,text/csv"
        maxCount={1}
        showUploadList={false}
        beforeUpload={async (file) => {
          const parsed = toImportRows(await file.text());
          if (!parsed.length) toast(t('No named lines found in file'), 'error');
          else if (parsed.length > IMPORT_LIMIT) toast(t('The file has {{n}} lines; the limit is {{max}}', { n: parsed.length, max: IMPORT_LIMIT }), 'error');
          setFailures([]);
          setRows(parsed.slice(0, IMPORT_LIMIT));
          return false;
        }}
      >
        <Button icon={<UploadOutlined />}>{t('Choose file')}</Button>
      </Upload>
      {failures.length > 0 && (
        <Alert
          type="error"
          style={{ marginTop: 12 }}
          message={t('{{n}} lines were not imported', { n: failures.length })}
          description={failures.slice(0, 8).map((f) => (
            <div key={f}>{f}</div>
          ))}
        />
      )}
      {rows.length > 0 && (
        <Table<ImportRow>
          style={{ marginTop: 12 }}
          size="small"
          rowKey="id"
          dataSource={rows}
          pagination={{ pageSize: 8, showSizeChanger: false }}
          scroll={{ x: true }}
          columns={[
            { title: t('Name'), dataIndex: 'legal_name' },
            { title: t('Fantasy'), dataIndex: 'trade_name' },
            { title: t('Document'), dataIndex: 'tax_id' },
          ]}
        />
      )}
    </Modal>
  );
}
