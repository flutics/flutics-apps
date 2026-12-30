import { t } from '../i18n';
import { AutoComplete, Col, Form, Input, InputNumber, Modal, Row, Select } from 'antd';
import { ITEM_KIND, UOMS } from '../utils/labels';
import { useRun } from '../hooks/useRun';

type Refetchable = { refetch: () => Promise<unknown> };

export function ItemFormModal({ open, onClose, refetch }: { open: boolean; onClose: () => void; refetch: Refetchable[] }) {
  const [form] = Form.useForm();
  const { run, busy } = useRun();

  const submit = async () => {
    const v = await form.validateFields();
    const res = await run(
      'save_item',
      { ...v, sku: String(v.sku).trim().toUpperCase(), name: String(v.name).trim(), active: true },
      { success: t('Registered item'), refetch },
    );
    if (res) {
      form.resetFields();
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      title={t('New item')}
      okText={t('Register item')}
      cancelText={t('Cancel')}
      onOk={submit}
      onCancel={onClose}
      confirmLoading={busy === 'save_item'}
      width={560}
    >
      <Form form={form} layout="vertical" requiredMark="optional" initialValues={{ kind: 'component', uom: 'un', min_qty: 0, reorder_qty: 0 }} style={{ marginTop: 16 }}>
        <Row gutter={12}>
          <Col xs={24} sm={10}>
            <Form.Item name="sku" label="SKU" rules={[{ required: true, whitespace: true, message: t('Enter the SKU') }]} extra={t('If the SKU already exists, the record is updated.')}>
              <Input placeholder={t('e.g. DV-LIS')} maxLength={64} style={{ textTransform: 'uppercase' }} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={14}>
            <Form.Item name="name" label={t('Name')} rules={[{ required: true, whitespace: true, message: t('Enter the name') }]}>
              <Input placeholder={t('e.g. Opal glass diffuser Lis')} maxLength={160} />
            </Form.Item>
          </Col>
          <Col xs={12}>
            <Form.Item name="kind" label={t('Type')} rules={[{ required: true, message: t('Choose the type') }]}>
              <Select options={Object.entries(ITEM_KIND).map(([value, label]) => ({ value, label }))} />
            </Form.Item>
          </Col>
          <Col xs={12}>
            <Form.Item name="uom" label={t('Unit')} rules={[{ required: true, message: t('Inform the unit') }]}>
              <AutoComplete options={UOMS.map((value) => ({ value }))} maxLength={12} />
            </Form.Item>
          </Col>
          <Col xs={12}>
            <Form.Item name="min_qty" label={t('Reorder level')}>
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={12}>
            <Form.Item name="reorder_qty" label={t('Buyback batch')}>
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  );
}
