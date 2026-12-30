import { t } from '../i18n';
import { useState } from 'react';
import { Form, InputNumber, Modal, Select } from 'antd';
import { navigateApp, useQuery } from '@flutics/sdk';
import { useDebounced } from '../hooks/useBreakpoint';
import { useRun } from '../hooks/useRun';
import { MoneyInput } from '../flutics-ui/forms';

type Refetchable = { refetch: () => Promise<unknown> };
type DraftRow = { id: string; status: string; supplier_id?: string; currency?: string };
type SupplierRow = { id: string; name: string; status: string; currency?: string };

export function NewPurchaseDraftModal({
  open,
  onClose,
  drafts,
  listRefetch,
}: {
  open: boolean;
  onClose: () => void;
  drafts: DraftRow[];
  listRefetch: Refetchable;
}) {
  const [form] = Form.useForm();
  const { run, busy } = useRun();
  const suppliers = useQuery<SupplierRow>('suppliers_list', {}, { enabled: open });
  const options = suppliers.rows.filter((s) => s.status !== 'inactive').map((s) => ({ value: s.id, label: s.name }));

  const submit = async () => {
    const v = await form.validateFields().catch(() => null);
    if (!v) return;
    const supplier = suppliers.rows.find((s) => s.id === v.supplier_id);
    const currency = String(supplier?.currency ?? 'BRL');
    const existing = drafts.find(
      (d) => d.status === 'draft' && d.supplier_id === v.supplier_id && String(d.currency ?? 'BRL') === currency,
    );
    if (existing) {
      form.resetFields();
      onClose();
      navigateApp(`/minutas/${existing.id}`);
      return;
    }
    const id = crypto.randomUUID();
    const res = await run(
      'create_purchase_draft',
      { id, supplier_id: v.supplier_id, currency },
      { success: t('Draft created'), refetch: [listRefetch] },
    );
    if (res) {
      form.resetFields();
      onClose();
      navigateApp(`/minutas/${id}`);
    }
  };

  return (
    <Modal
      open={open}
      title={t('New order')}
      okText={t('Create draft')}
      cancelText={t('Cancel')}
      onOk={submit}
      onCancel={() => {
        form.resetFields();
        onClose();
      }}
      confirmLoading={busy === 'create_purchase_draft'}
      forceRender
    >
      <Form form={form} layout="vertical" requiredMark={false} style={{ marginTop: 12 }}>
        <Form.Item name="supplier_id" label={t('Supplier')} rules={[{ required: true, message: t('Choose the supplier') }]}>
          <Select
            showSearch
            optionFilterProp="label"
            placeholder={t('Search by name')}
            loading={suppliers.loading}
            options={options}
            notFoundContent={t('No suppliers registered')}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export function AddDraftLineModal({
  open,
  onClose,
  draftId,
  currency,
  linked,
  refetch,
}: {
  open: boolean;
  onClose: () => void;
  draftId: string;
  currency: string;
  linked: string[];
  refetch: Refetchable[];
}) {
  const [form] = Form.useForm();
  const { run, busy } = useRun();
  const [term, setTerm] = useState('');
  const q = useDebounced(term.trim());
  const items = useQuery<{ id: string; sku: string; name: string }>('stock_list', { q: q || undefined, limit: 50 }, { enabled: open });

  const submit = async () => {
    const v = await form.validateFields().catch(() => null);
    if (!v) return;
    const args: Record<string, unknown> = { draft_id: draftId, item_id: v.item_id, qty: v.qty };
    if (v.unit_price != null) args.unit_price_minor = v.unit_price;
    const res = await run('add_draft_line', args, { success: t('Item added'), refetch });
    if (res) {
      form.resetFields();
      setTerm('');
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      title={t('Add item')}
      okText={t('Add')}
      cancelText={t('Cancel')}
      onOk={submit}
      onCancel={() => {
        form.resetFields();
        setTerm('');
        onClose();
      }}
      confirmLoading={busy === 'add_draft_line'}
      forceRender
    >
      <Form form={form} layout="vertical" requiredMark={false} style={{ marginTop: 12 }}>
        <Form.Item name="item_id" label="Item" rules={[{ required: true, message: t('Choose the item') }]}>
          <Select
            showSearch
            filterOption={false}
            onSearch={setTerm}
            loading={items.loading}
            placeholder={t('Search by SKU or name')}
            options={items.rows.filter((i) => !linked.includes(String(i.id))).map((i) => ({ value: i.id, label: `${i.sku} · ${i.name}` }))}
          />
        </Form.Item>
        <Form.Item name="qty" label={t('Quantity')} rules={[{ required: true, message: t('Enter the quantity') }, { type: 'number', min: 0.0001, message: t('Must be greater than zero') }]}>
          <InputNumber min={0.0001} decimalSeparator="," style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="unit_price" label={t('Unit price ({{currency}})', { currency })} help={t('Empty uses supplier catalog price')}>
          <MoneyInput currency={currency} />
        </Form.Item>
      </Form>
    </Modal>
  );
}