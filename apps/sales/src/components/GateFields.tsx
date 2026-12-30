import { t } from '../i18n';
import { Form, InputNumber, Select } from 'antd';
import { localized, localizedList, tabular } from '../flutics-ui';

export type GateValues = { production_gate: string; production_gate_pct: number; shipping_gate: string };

export const PRODUCTION_GATE_OPTIONS = localizedList([
  { value: 'none', label: 'No lock-in (payment after delivery)' },
  { value: 'first_installment', label: 'After the first installment paid' },
  { value: 'percent', label: 'After percentage paid' },
  { value: 'full', label: 'After full payment' },
]);
export const SHIPPING_GATE_OPTIONS = localizedList([
  { value: 'none', label: 'No lock' },
  { value: 'full', label: 'After full payment' },
]);
export const GATE_LABEL: Record<string, string> = localized({
  none: 'No lock',
  first_installment: 'First installment paid',
  percent: 'Percentage paid',
  full: 'Full payment',
});

/** Production and shipping gate inputs; `allowEmpty` adds the "use the workspace rule" choice for per-order overrides. */
export function GateFields({ allowEmpty = false }: { allowEmpty?: boolean }) {
  const empty = allowEmpty ? [{ value: '', label: t('Company rule') }] : [];
  return (
    <>
      <Form.Item name="production_gate" label={t('Start of production')}>
        <Select options={[...empty, ...PRODUCTION_GATE_OPTIONS]} />
      </Form.Item>
      <Form.Item noStyle shouldUpdate={(a, b) => a.production_gate !== b.production_gate}>
        {({ getFieldValue }) =>
          getFieldValue('production_gate') === 'percent' && (
            <Form.Item name="production_gate_pct" label={t('Percentage paid')} rules={[{ required: true, message: t('Enter the percentage') }]}>
              <InputNumber min={1} max={100} precision={0} suffix="%" style={tabular} />
            </Form.Item>
          )
        }
      </Form.Item>
      <Form.Item name="shipping_gate" label={t('Expedition release')}>
        <Select options={[...empty, ...SHIPPING_GATE_OPTIONS]} />
      </Form.Item>
    </>
  );
}
