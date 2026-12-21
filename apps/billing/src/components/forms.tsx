import { Button, DatePicker, Form, Input, InputNumber, Select } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { action, navigateApp, toast } from '@flutics/sdk';
import { FormDrawer, MoneyInput, blankToNull, notifyChanged, tabular, useOptions } from '../flutics-ui';
import { lineTotalMinor, schedule } from '../domain/aging';
import { formatMinor } from '../utils/formatMoney';
import { formatDatePt, paymentMethodOptions } from '../utils/labels';

const done = (message: string) => {
  toast(message);
  notifyChanged();
};

type ClientOpt = { id: string; legal_name: string; trade_name: string | null; sales_account_id: string | null };
// shortcut: pickers load the first 200 clients and filter in the browser; add server search past that.
export const useClientOptions = (on: boolean) =>
  useOptions<ClientOpt>('clients_list', on ? { limit: 200 } : null, (c) => ({ value: c.id, label: c.trade_name || c.legal_name }));

const CLIENT_FIELDS = ['legal_name', 'trade_name', 'tax_id_type', 'tax_id', 'email', 'phone', 'payment_terms', 'status', 'notes'];

export function ClientForm({ open, onClose, record }: { open: boolean; onClose: () => void; record?: Record<string, unknown> }) {
  return (
    <FormDrawer<Record<string, unknown>>
      open={open}
      onClose={onClose}
      recordId={record?.id as string | undefined}
      title={record ? 'Editar cliente' : 'Novo cliente'}
      submitLabel={record ? 'Salvar alterações' : 'Criar cliente'}
      initialValues={record ? Object.fromEntries(CLIENT_FIELDS.map((k) => [k, record[k]])) : { status: 'active', tax_id_type: 'none' }}
      onSubmit={async (v, id) => {
        const clean = blankToNull(v);
        await action('save_client', { id, ...clean, tax_id_type: clean.tax_id ? clean.tax_id_type : 'none' });
        done(record ? 'Cliente atualizado' : 'Cliente criado');
        if (!record) navigateApp(`/clientes/${id}`);
      }}
    >
      <Form.Item name="legal_name" label="Razão social ou nome" rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={240} autoFocus />
      </Form.Item>
      <Form.Item name="trade_name" label="Nome fantasia">
        <Input maxLength={240} />
      </Form.Item>
      <Form.Item name="tax_id_type" label="Tipo de documento">
        <Select
          options={[
            { value: 'none', label: 'Sem documento' },
            { value: 'cnpj', label: 'CNPJ' },
            { value: 'cpf', label: 'CPF' },
            { value: 'ein', label: 'EIN' },
            { value: 'vat', label: 'VAT' },
            { value: 'other', label: 'Outro' },
          ]}
        />
      </Form.Item>
      <Form.Item
        name="tax_id"
        label="Número do documento"
        dependencies={['tax_id_type']}
        rules={[
          ({ getFieldValue }) => ({
            validator: (_, v) => (v && getFieldValue('tax_id_type') === 'none' ? Promise.reject(new Error('Escolha o tipo de documento')) : Promise.resolve()),
          }),
        ]}
      >
        <Input maxLength={32} />
      </Form.Item>
      <Form.Item name="email" label="E-mail" rules={[{ type: 'email' }]}>
        <Input maxLength={320} inputMode="email" />
      </Form.Item>
      <Form.Item name="phone" label="Telefone">
        <Input maxLength={40} inputMode="tel" />
      </Form.Item>
      <Form.Item name="payment_terms" label="Condições de pagamento">
        <Input maxLength={120} placeholder="30/60/90" />
      </Form.Item>
      <Form.Item name="status" label="Situação">
        <Select
          options={[
            { value: 'active', label: 'Ativo' },
            { value: 'inactive', label: 'Inativo' },
          ]}
        />
      </Form.Item>
      <Form.Item name="notes" label="Observações">
        <Input.TextArea rows={3} maxLength={4000} />
      </Form.Item>
    </FormDrawer>
  );
}

type Item = { description?: string; product_code?: string; qty?: number; unit_price_minor?: number };
type InvoiceValues = { client_id: string; items: Item[]; count: number; first_due: Dayjs };

const itemsTotal = (items: (Item | undefined)[] = []) => items.reduce((s, i) => s + lineTotalMinor(Number(i?.qty ?? 0), Number(i?.unit_price_minor ?? 0)), 0);

export function InvoiceLineItemsList({ listName = 'items' }: { listName?: string }) {
  return (
    <Form.List name={listName}>
      {(fields, { add, remove }) => (
        <>
          {fields.map((f) => (
            <fieldset key={f.key} style={{ border: 0, padding: 0, margin: '0 0 8px' }}>
              <legend style={{ fontWeight: 600, marginBottom: 8, display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Item {f.name + 1}</span>
                {fields.length > 1 && <Button type="text" danger size="small" icon={<DeleteOutlined />} aria-label={`Remover item ${f.name + 1}`} onClick={() => remove(f.name)} />}
              </legend>
              <Form.Item name={[f.name, 'description']} label="Descrição" rules={[{ required: true, whitespace: true, message: 'Descreva o item' }]}>
                <Input maxLength={400} />
              </Form.Item>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 12 }}>
                <Form.Item name={[f.name, 'product_code']} label="Código">
                  <Input maxLength={64} />
                </Form.Item>
                <Form.Item name={[f.name, 'qty']} label="Quantidade" rules={[{ required: true, message: 'Informe a quantidade' }]}>
                  <InputNumber min={0.0001} decimalSeparator="," style={{ width: '100%' }} />
                </Form.Item>
                <Form.Item name={[f.name, 'unit_price_minor']} label="Preço unitário" rules={[{ required: true, message: 'Informe o preço' }]}>
                  <MoneyInput />
                </Form.Item>
              </div>
            </fieldset>
          ))}
          <Button block icon={<PlusOutlined />} onClick={() => add({ qty: 1 })} style={{ marginBottom: 20 }}>
            Adicionar item
          </Button>
        </>
      )}
    </Form.List>
  );
}

/** A free-form invoice. Invoices tied to a Sales order are created from the Import page. */
export function InvoiceForm({
  open,
  onClose,
  clientId,
  initial,
  currency,
}: {
  open: boolean;
  onClose: () => void;
  clientId?: string;
  /** Prefill for duplicate-from-invoice; omit for the default new-invoice drawer. */
  initial?: Partial<InvoiceValues>;
  /** Currency of the invoice being duplicated; new invoices default to BRL server-side. */
  currency?: string;
}) {
  const [form] = Form.useForm<InvoiceValues>();
  const clients = useClientOptions(open);
  const items = Form.useWatch('items', form);
  const count = Form.useWatch('count', form) ?? 1;
  const first = Form.useWatch('first_due', form);
  const total = itemsTotal(items);
  const plan = total > 0 && first ? schedule(total, count, first.format('YYYY-MM-DD')) : [];
  const defaults = { client_id: clientId, items: [{ qty: 1 }], count: 1, first_due: dayjs().add(30, 'day') };
  const initialValues = initial ? { ...defaults, ...initial, client_id: initial.client_id ?? clientId } : defaults;
  return (
    <FormDrawer<InvoiceValues>
      form={form}
      open={open}
      onClose={onClose}
      width={560}
      title="Nova fatura"
      submitLabel="Emitir fatura"
      initialValues={initialValues}
      onSubmit={async (v, clientRef) => {
        const lines = v.items.map((i, n) => ({ ...blankToNull(i), line_no: n + 1 }));
        const sum = itemsTotal(v.items);
        if (sum <= 0) throw new Error('O total da fatura precisa ser maior que zero.');
        await action('invoice_from_order', { client_id: v.client_id, lines, installments: schedule(sum, v.count, v.first_due.format('YYYY-MM-DD')), client_ref: clientRef, currency });
        done('Fatura emitida');
        navigateApp('/faturas');
      }}
    >
      <Form.Item name="client_id" label="Cliente" rules={[{ required: true, message: 'Escolha o cliente' }]} extra={!clients.loading && !clients.rows.length ? 'Cadastre um cliente antes de emitir.' : undefined}>
        <Select showSearch optionFilterProp="label" loading={clients.loading} options={clients.options} />
      </Form.Item>
      <InvoiceLineItemsList />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Form.Item name="count" label="Parcelas" rules={[{ required: true }]}>
          <InputNumber min={1} max={36} precision={0} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="first_due" label="Primeiro vencimento" rules={[{ required: true }]}>
          <DatePicker format="DD/MM/YYYY" allowClear={false} style={{ width: '100%' }} />
        </Form.Item>
      </div>
      <SchedulePreview total={total} plan={plan} />
    </FormDrawer>
  );
}

export function SchedulePreview({ total, plan, currency = 'BRL' }: { total: number; plan: { seq: number; due_date: string; amount_minor: number }[]; currency?: string }) {
  return (
    <div style={tabular}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 650, fontSize: 16 }}>
        <span>Total</span>
        <span>{formatMinor(total, currency)}</span>
      </div>
      {plan.length > 1 &&
        plan.map((p) => (
          <div key={p.seq} style={{ display: 'flex', justifyContent: 'space-between', opacity: 0.75, marginTop: 4 }}>
            <span>
              {p.seq}ª em {formatDatePt(p.due_date)}
            </span>
            <span>{formatMinor(p.amount_minor, currency)}</span>
          </div>
        ))}
    </div>
  );
}

type PaymentValues = { amount_minor: number; method: string; paid_at: Dayjs };

export function PaymentForm({
  open,
  onClose,
  invoiceId,
  currency,
  balance,
  suggested,
}: {
  open: boolean;
  onClose: () => void;
  invoiceId: string;
  currency: string;
  balance: number;
  suggested: number;
}) {
  return (
    <FormDrawer<PaymentValues>
      open={open}
      onClose={onClose}
      title="Registrar pagamento"
      submitLabel="Registrar pagamento"
      initialValues={{ method: 'pix', amount_minor: suggested, paid_at: dayjs() }}
      onSubmit={async (v, clientRef) => {
        await action('record_payment', { invoice_id: invoiceId, amount_minor: v.amount_minor, method: v.method, paid_at: v.paid_at.toISOString(), client_ref: clientRef });
        done('Pagamento registrado');
      }}
    >
      <Form.Item
        name="amount_minor"
        label="Valor recebido"
        extra={`Saldo da fatura: ${formatMinor(balance, currency)}. O valor quita as parcelas mais antigas primeiro.`}
        rules={[
          { required: true, message: 'Informe o valor' },
          { type: 'number', min: 1, max: balance, message: `Informe um valor entre ${formatMinor(1, currency)} e ${formatMinor(balance, currency)}` },
        ]}
      >
        <MoneyInput currency={currency} />
      </Form.Item>
      <Form.Item name="method" label="Método" rules={[{ required: true }]}>
        <Select options={paymentMethodOptions} />
      </Form.Item>
      <Form.Item name="paid_at" label="Data do pagamento" rules={[{ required: true }]}>
        <DatePicker format="DD/MM/YYYY" allowClear={false} disabledDate={(d) => d.isAfter(dayjs(), 'day')} style={{ width: '100%' }} />
      </Form.Item>
    </FormDrawer>
  );
}
