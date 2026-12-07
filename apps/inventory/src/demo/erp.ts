// Demo data for the E10–E12 screens, shaped like inventory.items, purchase lines and movements. Not read from the backend yet.
export type DemoItem = { id: string; sku: string; name: string; uom: string; on_hand: number; reserved: number; min_qty: number; reorder_qty: number };

export const DEMO_ITEMS: DemoItem[] = [
  { id: 'i1', sku: 'FR-100', name: 'Frasco de vidro 100 ml', uom: 'un', on_hand: 180, reserved: 40, min_qty: 150, reorder_qty: 500 },
  { id: 'i2', sku: 'TP-DOU', name: 'Tampa dourada', uom: 'un', on_hand: 620, reserved: 0, min_qty: 200, reorder_qty: 600 },
  { id: 'i3', sku: 'ES-LAV', name: 'Essência de lavanda', uom: 'l', on_hand: 8, reserved: 2, min_qty: 12, reorder_qty: 20 },
  { id: 'i4', sku: 'CX-12', name: 'Caixa para 12 unidades', uom: 'un', on_hand: 95, reserved: 30, min_qty: 100, reorder_qty: 300 },
  { id: 'i5', sku: 'ET-BR', name: 'Etiqueta branca', uom: 'un', on_hand: 2400, reserved: 0, min_qty: 1000, reorder_qty: 5000 },
];

export const availableOf = (i: Pick<DemoItem, 'on_hand' | 'reserved'>) => i.on_hand - i.reserved;
export const isLow = (i: Pick<DemoItem, 'on_hand' | 'reserved' | 'min_qty'>) => i.min_qty > 0 && availableOf(i) < i.min_qty;

export type DemoLine = { id: string; po: string; item: string; sku: string; uom: string; ordered: number; received: number };
export const DEMO_LINES: DemoLine[] = [
  { id: 'l1', po: 'PC-0042', item: 'Frasco de vidro 100 ml', sku: 'FR-100', uom: 'un', ordered: 500, received: 300 },
  { id: 'l2', po: 'PC-0042', item: 'Tampa dourada', sku: 'TP-DOU', uom: 'un', ordered: 500, received: 0 },
  { id: 'l3', po: 'PC-0043', item: 'Essência de lavanda', sku: 'ES-LAV', uom: 'l', ordered: 20, received: 20 },
  { id: 'l4', po: 'PC-0044', item: 'Caixa para 12 unidades', sku: 'CX-12', uom: 'un', ordered: 300, received: 100 },
];

export type MovementKind = 'receipt' | 'issue' | 'transfer';
export type DemoMovement = { id: string; kind: MovementKind; item: string; sku: string; uom: string; qty: number; from: string | null; to: string | null; at: string; reversed: boolean };
export const DEMO_MOVEMENTS: DemoMovement[] = [
  { id: 'm1', kind: 'receipt', item: 'Frasco de vidro 100 ml', sku: 'FR-100', uom: 'un', qty: 300, from: null, to: 'Depósito', at: '2026-12-05', reversed: false },
  { id: 'm2', kind: 'issue', item: 'Tampa dourada', sku: 'TP-DOU', uom: 'un', qty: 80, from: 'Produção', to: null, at: '2026-12-05', reversed: false },
  { id: 'm3', kind: 'transfer', item: 'Caixa para 12 unidades', sku: 'CX-12', uom: 'un', qty: 60, from: 'Depósito', to: 'Expedição', at: '2026-12-04', reversed: false },
  { id: 'm4', kind: 'receipt', item: 'Essência de lavanda', sku: 'ES-LAV', uom: 'l', qty: 20, from: null, to: 'Depósito', at: '2026-12-03', reversed: true },
  { id: 'm5', kind: 'issue', item: 'Etiqueta branca', sku: 'ET-BR', uom: 'un', qty: 400, from: 'Produção', to: null, at: '2026-12-02', reversed: false },
];
