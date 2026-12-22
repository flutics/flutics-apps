import { useState } from 'react';
import { Button, DatePicker, Form, Input, Modal, Select } from 'antd';
import dayjs from 'dayjs';
import { useQuery } from '@flutics/sdk';
import { useRun } from '../hooks/useRun';
import { formatQty } from '../utils/labels';
import { tabular } from './ui';

type LotRow = {
  id: string;
  item_id: string;
  lot_code: string;
  balance: number;
  expires_on?: string | null;
  expired?: boolean;
  expiring_soon?: boolean;
};

type Props = {
  itemId?: string;
  value?: string;
  onChange?: (lotId: string | undefined) => void;
  disabled?: boolean;
  uom?: string;
};

export function LotSelect({ itemId, value, onChange, disabled, uom }: Props) {
  const lots = useQuery<LotRow>('lots_list', { item_id: itemId, limit: 200 }, { enabled: Boolean(itemId) });
  // useQuery keeps the previous item's rows while the new item loads.
  const rows = lots.rows.filter((l) => l.item_id === itemId);
  const { run, busy } = useRun();
  const [creating, setCreating] = useState(false);
  const [form] = Form.useForm();

  const openCreate = () => {
    form.resetFields();
    setCreating(true);
  };

  const createLot = async () => {
    if (!itemId) return;
    const v = await form.validateFields();
    const code = String(v.lot_code).trim();
    if (rows.some((l) => l.lot_code === code)) {
      form.setFields([{ name: 'lot_code', errors: ['Já existe um lote com este código'] }]);
      return;
    }
    const expires = v.expires_on ? (v.expires_on as dayjs.Dayjs).format('YYYY-MM-DD') : undefined;
    const res = await run(
      'save_lot',
      {
        item_id: itemId,
        lot_code: code,
        expires_on: expires ?? null,
        notes: v.notes ? String(v.notes).trim() : null,
      },
      { success: 'Lote criado', refetch: [lots] },
    );
    if (!res) return;
    const row = res.rows[0] as { id?: string } | undefined;
    const id =
      row?.id ??
      rows.find((l) => l.lot_code === code)?.id ??
      (await lots.refetch())?.rows.find((l) => l.lot_code === code)?.id;
    if (id) onChange?.(id);
    setCreating(false);
  };

  if (!itemId) {
    return <Select disabled placeholder="Escolha o item primeiro" />;
  }

  return (
    <>
      <Select
        allowClear
        disabled={disabled}
        loading={lots.loading}
        placeholder="Sem lote"
        value={value}
        onChange={(id) => onChange?.(id)}
        options={rows.map((l) => ({
          value: l.id,
          label: l.lot_code,
        }))}
        optionRender={(o) => {
          const l = rows.find((x) => x.id === o.value);
          if (!l) return o.label;
          return (
            <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span>{l.lot_code}</span>
              <span style={{ ...tabular, fontSize: 12, opacity: 0.75 }}>saldo {formatQty(Number(l.balance), uom)}</span>
            </span>
          );
        }}
        dropdownRender={(menu) => (
          <>
            {menu}
            <div style={{ padding: '8px 8px 4px', borderTop: '1px solid rgba(0,0,0,0.06)' }}>
              <Button type="link" size="small" block onClick={openCreate} disabled={busy === 'save_lot'}>
                Criar lote…
              </Button>
            </div>
          </>
        )}
      />
      <Modal
        open={creating}
        title="Novo lote"
        okText="Salvar"
        cancelText="Cancelar"
        onOk={createLot}
        onCancel={() => { form.resetFields(); setCreating(false); }}
        confirmLoading={busy === 'save_lot'}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="lot_code" label="Código" rules={[{ required: true, whitespace: true, message: 'Informe o código' }]}>
            <Input maxLength={80} placeholder="Ex.: L2025-042" />
          </Form.Item>
          <Form.Item name="expires_on" label="Validade (opcional)">
            <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
          </Form.Item>
          <Form.Item name="notes" label="Observações (opcional)">
            <Input.TextArea maxLength={400} rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}