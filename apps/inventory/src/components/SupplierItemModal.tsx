import { t } from '../i18n';
import { useState } from 'react';
import { Col, Form, Input, InputNumber, Modal, Row, Select } from 'antd';
import { useQuery } from '@flutics/sdk';
import { useDebounced } from '../hooks/useBreakpoint';
import { useRun } from '../hooks/useRun';
import { fxExponent } from '../utils/money';

type Refetchable = { refetch: () => Promise<unknown> };

/** Links an item to a supplier (save_supplier_item creates the mapping; the lists only edit existing ones). */
export function SupplierItemModal({ open, onClose, supplierId, currency, linked, refetch }: { open: boolean; onClose: () => void; supplierId: string; currency: string; linked: string[]; refetch: Refetchable[] }) {
  const [form] = Form.useForm();
  const { run, busy } = useRun();
  const [term, setTerm] = useState('');
  const q = useDebounced(term.trim());
  const items = useQuery<{ id: string; sku: string; name: string }>('stock_list', { q: q || undefined, limit: 50 }, { enabled: open });

  const submit = async () => {
    const v = await form.validateFields().catch(() => null); // the form already shows the field errors
    if (!v) return;
    const price = v.price == null ? undefined : Math.round(Number(v.price) * 10 ** fxExponent(currency));
    const res = await run(
      'save_supplier_item',
      { supplier_id: supplierId, item_id: v.item_id, supplier_sku: v.supplier_sku?.trim() || undefined, price_minor: price, moq: v.moq ?? undefined, lead_time_days: v.lead_time_days ?? undefined },
      { success: t('Linked Item'), refetch },
    );
    if (res) {
      form.resetFields();
      onClose();
    }
  };

  return (
    <Modal open={open} title={t('Link item to supplier')} okText={t('Link')} cancelText={t('Cancel')} onOk={submit} onCancel={() => { form.resetFields(); onClose(); }} confirmLoading={busy === 'save_supplier_item'} forceRender>
      <Form form={form} layout="vertical" requiredMark="optional" style={{ marginTop: 16 }}>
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
        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item name="supplier_sku" label={t('Supplier ref.')}>
              <Input maxLength={60} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="price" label={t('Price ({{currency}})', { currency })}>
              <InputNumber min={0} step={0.01} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="moq" label={t('Min lot')}>
              <InputNumber min={0.0001} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="lead_time_days" label={t('Deadline (days)')}>
              <InputNumber min={0} precision={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  );
}
