import { useState } from 'react';
import { Button, Modal, Table } from 'antd';
import { RollbackOutlined } from '@ant-design/icons';
import { toast } from '@flutics/sdk';
import { PageHeader, Panel, Pill, Sku, tabular } from '../components/ui';
import { MOVEMENT_KIND, formatQty } from '../utils/labels';
import { DEMO_MOVEMENTS, type DemoMovement, type MovementKind } from '../demo/erp';

const EFFECT: Record<MovementKind, (m: DemoMovement) => string> = {
  receipt: (m) => `Retira ${formatQty(m.qty, m.uom)} de ${m.to}.`,
  issue: (m) => `Devolve ${formatQty(m.qty, m.uom)} a ${m.from}.`,
  transfer: (m) => `Devolve ${formatQty(m.qty, m.uom)} de ${m.to} a ${m.from}.`,
};
const TITLE: Record<MovementKind, string> = { receipt: 'Estornar recebimento', issue: 'Estornar saída', transfer: 'Estornar transferência' };

export function ReversalsPage() {
  const [rows, setRows] = useState(DEMO_MOVEMENTS);
  const [target, setTarget] = useState<DemoMovement | null>(null);

  return (
    <>
      <PageHeader eyebrow="Operação" title="Estornos" />
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        <Table<DemoMovement>
          size="middle"
          pagination={false}
          dataSource={rows}
          rowKey="id"
          scroll={{ x: 680 }}
          columns={[
            { title: 'Tipo', dataIndex: 'kind', render: (k: MovementKind) => <Pill tone={MOVEMENT_KIND[k]?.tone ?? 'neutral'}>{MOVEMENT_KIND[k]?.label ?? k}</Pill> },
            { title: 'Item', key: 'n', render: (_: unknown, r) => <><div>{r.item}</div><Sku>{r.sku}</Sku></> },
            { title: 'Quantidade', dataIndex: 'qty', align: 'right', onCell: () => ({ style: tabular }), render: (v: number, r) => formatQty(v, r.uom) },
            { title: 'Local', key: 'l', render: (_: unknown, r) => [r.from, r.to].filter(Boolean).join(' → ') },
            { title: 'Data', dataIndex: 'at', render: (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('pt-BR') },
            { title: '', key: 'a', align: 'right', render: (_: unknown, r) => r.reversed ? <Pill tone="neutral">Estornado</Pill> : <Button size="small" icon={<RollbackOutlined />} onClick={() => setTarget(r)}>Estornar</Button> },
          ]}
        />
      </Panel>
      <Modal
        open={!!target}
        title={target ? TITLE[target.kind] : ''}
        okText="Estornar"
        cancelText="Voltar"
        okButtonProps={{ danger: true }}
        onCancel={() => setTarget(null)}
        onOk={() => { if (target) { setRows((rs) => rs.map((r) => (r.id === target.id ? { ...r, reversed: true } : r))); toast('Estorno registrado'); } setTarget(null); }}
      >
        {target && <><div style={{ fontWeight: 600 }}>{target.item}</div><div>{EFFECT[target.kind](target)}</div></>}
      </Modal>
    </>
  );
}
