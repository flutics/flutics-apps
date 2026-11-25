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
      { success: 'Item cadastrado', refetch },
    );
    if (res) {
      form.resetFields();
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      title="Novo item"
      okText="Cadastrar item"
      cancelText="Cancelar"
      onOk={submit}
      onCancel={onClose}
      confirmLoading={busy === 'save_item'}
      width={560}
    >
      <Form form={form} layout="vertical" requiredMark="optional" initialValues={{ kind: 'component', uom: 'un', min_qty: 0, reorder_qty: 0 }} style={{ marginTop: 16 }}>
        <Row gutter={12}>
          <Col xs={24} sm={10}>
            <Form.Item name="sku" label="SKU" rules={[{ required: true, whitespace: true, message: 'Informe o SKU' }]} extra="Se o SKU já existir, o cadastro é atualizado.">
              <Input placeholder="Ex.: DV-LIS" maxLength={40} style={{ textTransform: 'uppercase' }} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={14}>
            <Form.Item name="name" label="Nome" rules={[{ required: true, whitespace: true, message: 'Informe o nome' }]}>
              <Input placeholder="Ex.: Difusor vidro opalino Lis" maxLength={160} />
            </Form.Item>
          </Col>
          <Col xs={12}>
            <Form.Item name="kind" label="Tipo" rules={[{ required: true, message: 'Escolha o tipo' }]}>
              <Select options={Object.entries(ITEM_KIND).map(([value, label]) => ({ value, label }))} />
            </Form.Item>
          </Col>
          <Col xs={12}>
            <Form.Item name="uom" label="Unidade" rules={[{ required: true, message: 'Informe a unidade' }]}>
              <AutoComplete options={UOMS.map((value) => ({ value }))} maxLength={12} />
            </Form.Item>
          </Col>
          <Col xs={12}>
            <Form.Item name="min_qty" label="Estoque mínimo">
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={12}>
            <Form.Item name="reorder_qty" label="Lote de recompra">
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  );
}
