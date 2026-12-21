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
      { success: 'Minuta criada', refetch: [listRefetch] },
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
      title="Novo pedido"
      okText="Criar minuta"
      cancelText="Cancelar"
      onOk={submit}
      onCancel={() => {
        form.resetFields();
        onClose();
      }}
      confirmLoading={busy === 'create_purchase_draft'}
      forceRender
    >
      <Form form={form} layout="vertical" requiredMark={false} style={{ marginTop: 12 }}>
        <Form.Item name="supplier_id" label="Fornecedor" rules={[{ required: true, message: 'Escolha o fornecedor' }]}>
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Busque por nome"
            loading={suppliers.loading}
            options={options}
            notFoundContent="Nenhum fornecedor cadastrado"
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
    const res = await run('add_draft_line', args, { success: 'Item adicionado', refetch });
    if (res) {
      form.resetFields();
      setTerm('');
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      title="Adicionar item"
      okText="Adicionar"
      cancelText="Cancelar"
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
        <Form.Item name="item_id" label="Item" rules={[{ required: true, message: 'Escolha o item' }]}>
          <Select
            showSearch
            filterOption={false}
            onSearch={setTerm}
            loading={items.loading}
            placeholder="Busque por SKU ou nome"
            options={items.rows.filter((i) => !linked.includes(String(i.id))).map((i) => ({ value: i.id, label: `${i.sku} · ${i.name}` }))}
          />
        </Form.Item>
        <Form.Item name="qty" label="Quantidade" rules={[{ required: true, message: 'Informe a quantidade' }, { type: 'number', min: 0.0001, message: 'Deve ser maior que zero' }]}>
          <InputNumber min={0.0001} decimalSeparator="," style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="unit_price" label={`Preço unitário (${currency})`} help="Vazio usa o preço do catálogo do fornecedor">
          <MoneyInput currency={currency} />
        </Form.Item>
      </Form>
    </Modal>
  );
}