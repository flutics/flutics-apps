import { t } from '../i18n';
import { useEffect, useMemo, useState } from 'react';
import { Form, InputNumber, Modal, Select, theme } from 'antd';
import { navigateApp, query, useQuery } from '@flutics/sdk';
import { Sku, tabular } from './ui';
import { useRun } from '../hooks/useRun';
import { defaultSupplierId, suggestReorderQty } from '../utils/reorder';
import { formatQty } from '../utils/labels';

export type ReorderStockRow = {
  id: string;
  sku: string;
  name: string;
  uom: string;
  on_hand: number;
  incoming_qty: number;
  available: number;
  min_qty: number;
  reorder_qty: number;
  supplier_id?: string | null;
};

type Refetchable = { refetch: () => Promise<unknown> };
type DraftRow = { id: string; status: string; supplier_id?: string; currency?: string };
type SupplierRow = { id: string; name: string; status: string; currency?: string };

export function ReorderModal({
  open,
  onClose,
  items,
  refetch,
}: {
  open: boolean;
  onClose: () => void;
  items: ReorderStockRow[];
  refetch: Refetchable;
}) {
  const { token } = theme.useToken();
  const [form] = Form.useForm<{ supplier_id: string }>();
  const { run, busy } = useRun();
  const [qtyByItem, setQtyByItem] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const suppliers = useQuery<SupplierRow>('suppliers_list', {}, { enabled: open });
  const drafts = useQuery<DraftRow>('drafts_list', { status: 'all' }, { enabled: open });

  const supplierOptions = useMemo(
    () => suppliers.rows.filter((s) => s.status !== 'inactive').map((s) => ({ value: s.id, label: s.name })),
    [suppliers.rows],
  );

  // Seed once per open: a refetch while editing must not wipe the user's quantities.
  useEffect(() => {
    if (!open) return;
    const initial: Record<string, number> = {};
    for (const r of items) initial[r.id] = suggestReorderQty(r);
    setQtyByItem(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Default supplier only among selectable (active) suppliers; never overrides the user's pick.
  useEffect(() => {
    if (!open || form.getFieldValue('supplier_id')) return;
    const d = defaultSupplierId(items);
    if (d && supplierOptions.some((o) => o.value === d)) form.setFieldsValue({ supplier_id: d });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, supplierOptions]);

  const setQty = (itemId: string, value: number | null) => {
    setQtyByItem((prev) => ({ ...prev, [itemId]: Number(value ?? 0) }));
  };

  const invalidQty = items.some((r) => !Number(qtyByItem[r.id]) || Number(qtyByItem[r.id]) <= 0);
  const okDisabled = !items.length || invalidQty;

  const submit = async () => {
    if (submitting || !items.length || invalidQty) return;
    const v = await form.validateFields().catch(() => null);
    if (!v) return;
    const supplier = suppliers.rows.find((s) => s.id === v.supplier_id);
    const currency = String(supplier?.currency ?? 'BRL');
    const existing = drafts.rows.find(
      (d) => d.status === 'draft' && d.supplier_id === v.supplier_id && String(d.currency ?? 'BRL') === currency,
    );

    setSubmitting(true);
    try {
      let draftId = existing?.id;
      if (!draftId) {
        draftId = crypto.randomUUID();
        const created = await run(
          'create_purchase_draft',
          { id: draftId, supplier_id: v.supplier_id, currency },
          { refetch: [refetch, drafts] },
        );
        if (!created) return;
      }
      // A reused or half-filled draft already holds some items (unique per draft+item): skip those.
      const present = new Set<string>();
      const res = await query<{ item_id: string }>('draft_lines', { draft_id: draftId });
      for (const l of res.rows) present.add(String(l.item_id));
      for (const r of items) {
        if (present.has(r.id)) continue;
        const qty = Number(qtyByItem[r.id]);
        if (!(qty > 0)) continue;
        const res = await run('add_draft_line', { draft_id: draftId, item_id: r.id, qty }, { refetch: [refetch, drafts] });
        if (!res) return;
      }
      form.resetFields();
      setQtyByItem({});
      onClose();
      navigateApp(`/minutas/${draftId}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={t('Generate purchase order')}
      okText={t('Generate draft')}
      cancelText={t('Cancel')}
      onOk={submit}
      onCancel={() => {
        form.resetFields();
        onClose();
      }}
      okButtonProps={{ disabled: okDisabled }}
      confirmLoading={submitting || busy === 'create_purchase_draft' || busy === 'add_draft_line'}
      forceRender
      width={560}
    >
      <Form form={form} layout="vertical" requiredMark={false} style={{ marginTop: 12 }}>
        <Form.Item name="supplier_id" label={t('Supplier')} rules={[{ required: true, message: t('Choose the supplier') }]}>
          <Select
            showSearch
            optionFilterProp="label"
            placeholder={t('Search by name')}
            loading={suppliers.loading}
            options={supplierOptions}
            notFoundContent={t('No suppliers registered')}
          />
        </Form.Item>
      </Form>
      {invalidQty && items.length > 0 && (
        <div role="alert" style={{ color: token.colorError, fontSize: 13, marginBottom: 8 }}>
          {t('Each item needs quantity greater than zero.')}
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: 360, overflowY: 'auto' }}>
        {items.map((r) => (
          <div
            key={r.id}
            style={{
              border: `1px solid ${token.colorBorderSecondary}`,
              borderRadius: token.borderRadius,
              padding: 12,
            }}
          >
            <div style={{ fontWeight: 600, lineHeight: 1.35 }}>{r.name}</div>
            <Sku>{r.sku}</Sku>
            <div style={{ ...tabular, fontSize: 12.5, color: token.colorTextSecondary, marginTop: 8, lineHeight: 1.5 }}>
              {t('On hand {{onHand}} · On order {{onOrder}} · Minimum {{min}}', { onHand: formatQty(r.on_hand, r.uom), onOrder: formatQty(r.incoming_qty, r.uom), min: formatQty(r.min_qty, r.uom) })}
            </div>
            <div style={{ marginTop: 10 }}>
              <label htmlFor={`reorder-qty-${r.id}`} style={{ display: 'block', marginBottom: 4, fontSize: 13 }}>
                {t('Quantity')}
              </label>
              <InputNumber
                id={`reorder-qty-${r.id}`}
                min={0.0001}
                decimalSeparator=","
                style={{ width: '100%' }}
                value={qtyByItem[r.id]}
                onChange={(v) => setQty(r.id, v)}
              />
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}