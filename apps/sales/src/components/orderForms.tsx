import { t } from '../i18n';
import { DatePicker, Form, Input, InputNumber, Select, Switch } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { action, navigateApp, query, toast } from '@flutics/sdk';
import { FormDrawer, MoneyInput, blankToNull, notifyChanged, tabular, useOptions } from '../flutics-ui';
import { useAccountOptions, useContactOptions } from './crmForms';
import { PaymentTermSelect } from './paymentTerms';
import { formatMinor } from '../utils/formatMoney';
import { MAKE_POLICY_LABEL, PRODUCT_STATUS_LABEL, options } from '../utils/labels';

const done = (message: string) => {
  toast(message);
  notifyChanged();
};
// Only an empty catalog gets the hint; a search that matches nothing keeps antd's default text.
const emptyList = (loading: boolean, count: number, hint: string) => (!loading && count === 0 ? hint : undefined);
const NO_PRODUCTS = () => t('No products registered. Register in Products.');
const NO_ACCOUNTS = () => t('No companies registered. Register in Companies.');
const NO_CONTACTS = () => t('No contacts registered. Register in Contacts.');
const day = (v: unknown) => (v ? dayjs(String(v)) : null);

type QuoteValues = { account_id: string; contact_id?: string | null; opportunity_id?: string | null; valid_until?: Dayjs | null; payment_term_id?: string | null; notes?: string | null };

export function QuoteForm({ open, onClose, record, accountId }: { open: boolean; onClose: () => void; record?: Record<string, unknown>; accountId?: string }) {
  const accounts = useAccountOptions(open);
  const contacts = useContactOptions(open);
  const opps = useOptions<{ id: string; title: string; account_name: string | null }>('pipeline', open ? {} : null, (o) => ({
    value: o.id,
    label: o.account_name ? `${o.title} (${o.account_name})` : o.title,
  }));
  const settings = useOptions<{ quote_validity_days: number }>('get_settings', open && !record ? {} : null, () => ({ value: '', label: '' }));
  const days = settings.rows[0]?.quote_validity_days ?? 15;
  return (
    <FormDrawer<QuoteValues>
      open={open}
      onClose={onClose}
      recordId={record?.id as string | undefined}
      title={record ? t('Edit quote') : t('New quote')}
      submitLabel={record ? t('Save changes') : t('Create quote')}
      initialValues={
        record
          ? {
              account_id: record.account_id as string,
              contact_id: record.contact_id as string,
              opportunity_id: record.opportunity_id as string,
              valid_until: day(record.valid_until),
              payment_term_id: record.payment_term_id as string,
              notes: record.notes as string,
            }
          : { account_id: accountId }
      }
      onSubmit={async (v, id) => {
        const validUntil = v.valid_until ?? (record ? null : dayjs().add(days, 'day'));
        await action('save_quote', { id, ...blankToNull({ ...v, valid_until: validUntil?.format('YYYY-MM-DD') }) });
        done(record ? t('Quote updated') : t('Quote created'));
        if (!record) navigateApp(`/orcamentos/${id}`);
      }}
    >
      <Form.Item name="account_id" label={t('Company')} rules={[{ required: true, message: t('Choose the company') }]}>
        <Select showSearch optionFilterProp="label" loading={accounts.loading} options={accounts.options} notFoundContent={emptyList(accounts.loading, accounts.options.length, NO_ACCOUNTS())} />
      </Form.Item>
      <Form.Item name="contact_id" label={t('Contact')}>
        <Select allowClear showSearch optionFilterProp="label" loading={contacts.loading} options={contacts.options} notFoundContent={emptyList(contacts.loading, contacts.options.length, NO_CONTACTS())} />
      </Form.Item>
      <Form.Item name="opportunity_id" label={t('Opportunity')}>
        <Select allowClear showSearch optionFilterProp="label" loading={opps.loading} options={opps.options} />
      </Form.Item>
      <Form.Item name="valid_until" label={t('Valid until')} extra={record ? undefined : t('Blank: {{n}} days from today.', { n: days })}>
        <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
      </Form.Item>
      <PaymentTermSelect open={open} />
      <Form.Item name="notes" label={t('Notes')}>
        <Input.TextArea rows={4} maxLength={4000} />
      </Form.Item>
    </FormDrawer>
  );
}

type OrderValues = { account_id: string; promised_date?: Dayjs | null; payment_term_id?: string | null; notes?: string | null };

export function OrderForm({ open, onClose, record }: { open: boolean; onClose: () => void; record?: Record<string, unknown> }) {
  const accounts = useAccountOptions(open);
  return (
    <FormDrawer<OrderValues>
      open={open}
      onClose={onClose}
      recordId={record?.id as string | undefined}
      title={record ? t('Edit order') : t('New order')}
      submitLabel={record ? t('Save changes') : t('Create order')}
      initialValues={
        record
          ? {
              account_id: record.account_id as string,
              promised_date: day(record.promised_date),
              payment_term_id: record.payment_term_id as string,
              notes: record.notes as string,
            }
          : {}
      }
      onSubmit={async (v, id) => {
        await action('save_order', { id, ...blankToNull({ ...v, promised_date: v.promised_date?.format('YYYY-MM-DD') }) });
        done(record ? t('Updated order') : t('Draft created. Add the items.'));
        if (!record) navigateApp(`/pedidos/${id}`);
      }}
    >
      <Form.Item name="account_id" label={t('Customer')} rules={[{ required: true, message: t('Choose the customer') }]}>
        <Select showSearch optionFilterProp="label" loading={accounts.loading} options={accounts.options} notFoundContent={emptyList(accounts.loading, accounts.options.length, NO_ACCOUNTS())} />
      </Form.Item>
      <Form.Item name="promised_date" label={t('Promised delivery')}>
        <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
      </Form.Item>
      <PaymentTermSelect open={open} />
      <Form.Item name="notes" label={t('Notes')}>
        <Input.TextArea rows={4} maxLength={4000} />
      </Form.Item>
    </FormDrawer>
  );
}

export type EditableLine = {
  id: string;
  line_no: number;
  product_id?: string;
  description?: string | null;
  qty: number;
  uom: string;
  unit_price_minor?: number;
  discount_bp?: number;
};
type ProductOpt = { id: string; code: string; name: string; uom: string; list_price_minor: number };
type LineValues = { product_id: string; description?: string | null; qty: number; unit_price_minor: number; discount_pct?: number };

/** Add or edit one item of a draft quote or order. */
export function LineForm({
  open,
  onClose,
  kind,
  parentId,
  lines,
  record,
}: {
  open: boolean;
  onClose: () => void;
  kind: 'quote' | 'order';
  parentId: string;
  lines: EditableLine[];
  record?: EditableLine;
}) {
  const [form] = Form.useForm<LineValues>();
  const products = useOptions<ProductOpt>('products_list', open ? { limit: 200 } : null, (p) => ({ value: p.id, label: `${p.code} ${p.name}` }));
  const qty = Form.useWatch('qty', form) ?? 0;
  const price = Form.useWatch('unit_price_minor', form) ?? 0;
  const discount = Form.useWatch('discount_pct', form) ?? 0;
  return (
    <FormDrawer<LineValues>
      form={form}
      open={open}
      onClose={onClose}
      recordId={record?.id}
      title={record ? t('Edit item {{n}}', { n: record.line_no }) : t('Add item')}
      submitLabel={record ? t('Save item') : t('Add item')}
      initialValues={
        record
          ? {
              product_id: record.product_id,
              description: record.description,
              qty: Number(record.qty),
              unit_price_minor: Number(record.unit_price_minor ?? 0),
              discount_pct: Number(record.discount_bp ?? 0) / 100,
            }
          : { qty: 1, discount_pct: 0 }
      }
      onSubmit={async ({ discount_pct, ...v }, id) => {
        const product = products.rows.find((p) => p.id === v.product_id);
        // Re-read numbers at save time: another user may have added a line meanwhile.
        const current = await query<{ line_no: number }>(kind === 'quote' ? 'quote_lines_list' : 'order_lines', { [`${kind}_id`]: parentId });
        const lineNo = record?.line_no ?? Math.max(0, ...lines.map((l) => l.line_no), ...current.rows.map((l) => l.line_no)) + 1;
        await action(kind === 'quote' ? 'save_quote_line' : 'save_order_line', {
          id,
          [`${kind}_id`]: parentId,
          line_no: lineNo,
          ...blankToNull(v),
          uom: product?.uom ?? record?.uom ?? 'un',
          discount_bp: Math.round((discount_pct ?? 0) * 100),
        });
        done(record ? t('Saved item') : t('Item added'));
      }}
    >
      <Form.Item name="product_id" label={t('Product')} rules={[{ required: true, message: t('Choose the product') }]}>
        <Select
          showSearch
          optionFilterProp="label"
          loading={products.loading}
          options={products.options}
          notFoundContent={emptyList(products.loading, products.options.length, NO_PRODUCTS())}
          onChange={async (id) => {
            // A quote prices the product for its company (price list, else list price). The price starts empty: if the lookup fails, the server prices a new line with 0 the same way.
            form.setFieldValue('unit_price_minor', kind === 'quote' ? 0 : Number(products.rows.find((p) => p.id === id)?.list_price_minor ?? 0));
            if (kind !== 'quote') return;
            try {
              const quote = (await query<{ account_id: string }>('quote_detail', { quote_id: parentId })).rows[0];
              const price = quote && (await query<{ unit_price_minor: number | string }>('product_price', { account_id: quote.account_id, product_id: id })).rows[0];
              if (price && form.getFieldValue('product_id') === id && !form.getFieldValue('unit_price_minor')) form.setFieldValue('unit_price_minor', Number(price.unit_price_minor));
            } catch {
              /* left at 0: the server fills it in on save */
            }
          }}
        />
      </Form.Item>
      <Form.Item name="description" label={t('Description or finish')}>
        <Input maxLength={400} />
      </Form.Item>
      <Form.Item name="qty" label={t('Quantity')} rules={[{ required: true, message: t('Enter the quantity') }]}>
        <InputNumber min={0.0001} decimalSeparator="," style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="unit_price_minor" label={t('Unit price')} rules={[{ required: true, message: t('Enter the price') }]}>
        <MoneyInput />
      </Form.Item>
      <Form.Item name="discount_pct" label={t('Discount')}>
        <InputNumber min={0} max={100} precision={2} decimalSeparator="," suffix="%" style={{ width: '100%' }} />
      </Form.Item>
      <div style={{ ...tabular, display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: 15 }}>
        <span>{t('Item total')}</span>
        <span>{formatMinor(Math.round(qty * price * (1 - discount / 100)))}</span>
      </div>
    </FormDrawer>
  );
}

type ProductValues = Record<string, unknown>;
const PRODUCT_FIELDS = ['code', 'name', 'family', 'finish', 'uom', 'make_policy', 'inventory_item_id', 'stocked', 'list_price_minor', 'lead_time_days', 'status', 'category_id'];
type StockItem = { id: string; sku: string; name: string; uom: string };
export const useStockItems = (on: boolean) => useOptions<StockItem>('stock_items', on ? {} : null, (i) => ({ value: i.id, label: `${i.sku} ${i.name}` }));
const useCatalogItems = (on: boolean, productId?: string) =>
  useOptions<StockItem>('catalog_items', on ? { product_id: productId } : null, (i) => ({ value: i.id, label: `${i.sku} ${i.name}` }));

export function ProductForm({ open, onClose, record }: { open: boolean; onClose: () => void; record?: ProductValues }) {
  const [form] = Form.useForm<ProductValues>();
  // Only items not yet priced by another product are offered; the product's own item stays visible while editing.
  const items = useCatalogItems(open, record?.id as string | undefined);
  const categories = useOptions<{ id: string; name: string }>('categories_list', open ? {} : null, (c) => ({ value: c.id, label: c.name }));
  return (
    <FormDrawer<ProductValues>
      form={form}
      open={open}
      onClose={onClose}
      recordId={record?.id as string | undefined}
      title={record ? t('Edit product') : t('New product')}
      submitLabel={record ? t('Save changes') : t('Create product')}
      initialValues={
        record
          ? { ...Object.fromEntries(PRODUCT_FIELDS.map((k) => [k, record[k]])), stocked: Boolean(record.stocked), list_price_minor: Number(record.list_price_minor ?? 0) }
          : { make_policy: 'make', status: 'active', uom: 'un', lead_time_days: 7, list_price_minor: 0, stocked: false }
      }
      onSubmit={async (v, id) => {
        const item = items.rows.find((i) => i.id === v.inventory_item_id);
        await action('save_product', {
          id,
          ...blankToNull({
            ...v,
            // The Inventory item owns SKU, name and unit; keep a legacy row's own values while it has no item.
            code: item?.sku ?? v.code ?? record?.code,
            name: item?.name ?? v.name ?? record?.name,
            uom: item?.uom ?? v.uom ?? record?.uom,
          }),
        });
        done(record ? t('Updated product') : t('Product created'));
        if (!record) navigateApp(`/produtos/${id}`);
      }}
    >
      <Form.Item
        name="inventory_item_id"
        label={t('Item in Stock')}
        rules={record ? [] : [{ required: true, message: t('Choose the item from Stock') }]}
        extra={t('The item defines the SKU, name, and unit of the product.')}
      >
        <Select allowClear showSearch optionFilterProp="label" loading={items.loading} options={items.options} />
      </Form.Item>
      <Form.Item name="category_id" label={t('Category')}>
        <Select allowClear showSearch optionFilterProp="label" loading={categories.loading} options={categories.options} />
      </Form.Item>
      <Form.Item name="family" label={t('Family')}>
        <Input maxLength={64} />
      </Form.Item>
      <Form.Item name="finish" label={t('Finish')}>
        <Input maxLength={64} />
      </Form.Item>
      <Form.Item name="list_price_minor" label={t('List price')}>
        <MoneyInput />
      </Form.Item>
      <Form.Item name="make_policy" label={t('How is it obtained')}>
        <Select options={options(MAKE_POLICY_LABEL)} />
      </Form.Item>
      <Form.Item noStyle shouldUpdate={(a, b) => a.make_policy !== b.make_policy}>
        {({ getFieldValue }) =>
          getFieldValue('make_policy') === 'make' ? (
            <Form.Item name="stocked" label={t('Deliver from ready stock')} valuePropName="checked" extra={t('On: separates the finished item. Off: Assembles by bill of materials.')}>
              <Switch />
            </Form.Item>
          ) : null
        }
      </Form.Item>
      <Form.Item name="lead_time_days" label={t('Production deadline')}>
        <InputNumber min={0} precision={0} suffix={t('days')} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="status" label={t('Status')}>
        <Select options={options(PRODUCT_STATUS_LABEL)} />
      </Form.Item>
    </FormDrawer>
  );
}

type BomValues = { component_item_id: string; qty_per: number; scrap_pct?: number; notes?: string };

export function BomForm({ open, onClose, productId, revision }: { open: boolean; onClose: () => void; productId: string; revision: number }) {
  const items = useStockItems(open);
  return (
    <FormDrawer<BomValues>
      open={open}
      onClose={onClose}
      title={t('Add component')}
      submitLabel={t('Add component')}
      initialValues={{ qty_per: 1, scrap_pct: 0 }}
      onSubmit={async (v, id) => {
        await action('save_bom_line', {
          id,
          product_id: productId,
          revision,
          uom: items.rows.find((i) => i.id === v.component_item_id)?.uom ?? 'un',
          ...blankToNull(v),
        });
        done(t('Added component'));
      }}
    >
      <Form.Item name="component_item_id" label={t('Stock Item')} rules={[{ required: true, message: t('Choose the component') }]}>
        <Select showSearch optionFilterProp="label" loading={items.loading} options={items.options} />
      </Form.Item>
      <Form.Item name="qty_per" label={t('Quantity per unit')} rules={[{ required: true }]}>
        <InputNumber min={0.0001} decimalSeparator="," style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="scrap_pct" label={t('Expected loss')}>
        <InputNumber min={0} max={100} decimalSeparator="," suffix="%" style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="notes" label={t('Notes')}>
        <Input maxLength={400} />
      </Form.Item>
    </FormDrawer>
  );
}
