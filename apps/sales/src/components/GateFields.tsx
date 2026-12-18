import { Form, Input, InputNumber, Select, Space } from 'antd';
import { tabular } from '../flutics-ui';

export type GateValues = { production_gate: string; production_gate_pct: number; shipping_gate: string };

export const PRODUCTION_GATE_OPTIONS = [
  { value: 'none', label: 'Sem trava (pagamento após a entrega)' },
  { value: 'first_installment', label: 'Após a primeira parcela paga' },
  { value: 'percent', label: 'Após percentual pago' },
  { value: 'full', label: 'Após o pagamento total' },
];
export const SHIPPING_GATE_OPTIONS = [
  { value: 'none', label: 'Sem trava' },
  { value: 'full', label: 'Após o pagamento total' },
];
export const GATE_LABEL: Record<string, string> = {
  none: 'Sem trava',
  first_installment: 'Primeira parcela paga',
  percent: 'Percentual pago',
  full: 'Pagamento total',
};

/** Production and shipping gate inputs; `allowEmpty` adds the "use the workspace rule" choice for per-order overrides. */
export function GateFields({ allowEmpty = false }: { allowEmpty?: boolean }) {
  const empty = allowEmpty ? [{ value: '', label: 'Regra da empresa' }] : [];
  return (
    <>
      <Form.Item name="production_gate" label="Início da produção">
        <Select options={[...empty, ...PRODUCTION_GATE_OPTIONS]} />
      </Form.Item>
      <Form.Item noStyle shouldUpdate={(a, b) => a.production_gate !== b.production_gate}>
        {({ getFieldValue }) =>
          getFieldValue('production_gate') === 'percent' && (
            <Form.Item name="production_gate_pct" label="Percentual pago" rules={[{ required: true, message: 'Informe o percentual' }]}>
              <Space.Compact block style={tabular}>
                <InputNumber min={1} max={100} precision={0} style={{ width: '100%' }} />
                <Input style={{ width: 42, pointerEvents: 'none', textAlign: 'center' }} disabled tabIndex={-1} value="%" />
              </Space.Compact>
            </Form.Item>
          )
        }
      </Form.Item>
      <Form.Item name="shipping_gate" label="Liberação da expedição">
        <Select options={[...empty, ...SHIPPING_GATE_OPTIONS]} />
      </Form.Item>
    </>
  );
}
