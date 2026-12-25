import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  billMatch,
  matchPo,
  poStatusLabel,
  remainingToBill,
  type PoMatchRow,
} from '../src/domain/threeWayMatch';

const yaml = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');

const po = (over: Partial<PoMatchRow> = {}): PoMatchRow => ({
  po_id: 'p1',
  po_number: 'PO-1',
  supplier: 'Fornecedor',
  status: 'received',
  currency: 'BRL',
  ordered_minor: 10_000,
  received_minor: 10_000,
  billed_minor: 0,
  ...over,
});

describe('matchPo', () => {
  it('marks conferido when billed matches received within tolerance', () => {
    expect(matchPo({ ordered_minor: 10_000, received_minor: 10_000, billed_minor: 10_000 })).toBe('conferido');
    expect(matchPo({ ordered_minor: 10_000, received_minor: 10_000, billed_minor: 9_999 })).toBe('conferido');
    expect(matchPo({ ordered_minor: 10_000, received_minor: 10_000, billed_minor: 10_001 })).toBe('conferido');
  });

  it('marks parcial when billed is below received beyond tolerance', () => {
    expect(matchPo({ ordered_minor: 10_000, received_minor: 10_000, billed_minor: 5_000 })).toBe('parcial');
  });

  it('marks divergencia when billed exceeds ordered or received beyond tolerance', () => {
    expect(matchPo({ ordered_minor: 10_000, received_minor: 10_000, billed_minor: 10_002 })).toBe('divergencia');
    expect(matchPo({ ordered_minor: 10_000, received_minor: 8_000, billed_minor: 8_002 })).toBe('divergencia');
    expect(matchPo({ ordered_minor: 10_000, received_minor: 0, billed_minor: 100 })).toBe('divergencia');
  });

  it('transitions parcial -> conferido -> parcial -> divergencia across partial receipts and bills', () => {
    const po = { ordered_minor: 10_000, received_minor: 4_000 };
    expect(matchPo({ ...po, billed_minor: 0 })).toBe('parcial');
    expect(matchPo({ ...po, billed_minor: 4_000 })).toBe('conferido');
    expect(matchPo({ ordered_minor: 10_000, received_minor: 10_000, billed_minor: 4_000 })).toBe('parcial');
    expect(matchPo({ ordered_minor: 10_000, received_minor: 10_000, billed_minor: 10_000 })).toBe('conferido');
    expect(matchPo({ ordered_minor: 10_000, received_minor: 10_000, billed_minor: 10_002 })).toBe('divergencia');
  });

  it('flags price and quantity mismatches against receipts and the order', () => {
    // 5 received at 1000 = 5000; bill for 6000 (higher price) diverges.
    expect(matchPo({ ordered_minor: 10_000, received_minor: 5_000, billed_minor: 6_000 })).toBe('divergencia');
    // Ordered 10, received 4, billed for all 10 = 10000 diverges.
    expect(matchPo({ ordered_minor: 10_000, received_minor: 4_000, billed_minor: 10_000 })).toBe('divergencia');
    // Under-billing received stock is parcial, not divergencia.
    expect(matchPo({ ordered_minor: 10_000, received_minor: 5_000, billed_minor: 3_000 })).toBe('parcial');
  });

  it('does not call an unreceived, unbilled order conferido', () => {
    expect(matchPo({ ordered_minor: 10_000, received_minor: 0, billed_minor: 0 })).toBe('parcial');
  });
});

describe('billMatch', () => {
  const map = new Map([[po().po_id, po({ billed_minor: 10_000 })]]);

  it('returns null without po_id, missing PO, or currency mismatch', () => {
    expect(billMatch({ currency: 'BRL' }, map)).toBeNull();
    expect(billMatch({ po_id: 'missing', currency: 'BRL' }, map)).toBeNull();
    expect(billMatch({ po_id: 'p1', currency: 'USD' }, map)).toBeNull();
  });

  it('uses aggregated billed_minor from the PO row', () => {
    expect(billMatch({ po_id: 'p1', currency: 'BRL' }, map)).toBe('conferido');
    const partial = new Map([['p2', po({ po_id: 'p2', ordered_minor: 20_000, received_minor: 20_000, billed_minor: 5_000 })]]);
    expect(billMatch({ po_id: 'p2', currency: 'BRL' }, partial)).toBe('parcial');
    const divergent = new Map([['p3', po({ po_id: 'p3', ordered_minor: 20_000, received_minor: 20_000, billed_minor: 25_000 })]]);
    expect(billMatch({ po_id: 'p3', currency: 'BRL' }, divergent)).toBe('divergencia');
    expect(billMatch({ po_id: null, currency: 'BRL' }, map)).toBeNull();
  });
});

describe('remainingToBill', () => {
  it('returns max(received - billed, 0)', () => {
    expect(remainingToBill({ received_minor: 10_000, billed_minor: 3_000 })).toBe(7_000);
    expect(remainingToBill({ received_minor: 10_000, billed_minor: 12_000 })).toBe(0);
  });
});

describe('po_matching SQL aggregates non-void bills in matching currency', () => {
  it('sums bills with status <> void and currency match', () => {
    expect(yaml).toMatch(/id: po_matching[\s\S]*purchase_order_receiving_v1/);
    expect(yaml).toMatch(/po_matching[\s\S]*b\.status <> 'void'/);
    expect(yaml).toMatch(/po_matching[\s\S]*coalesce\(b\.currency, 'BRL'\) = r\.currency/);
  });
});

describe('save_bill PO linkage manifest', () => {
  it('imports inventory receiving and passes po args to billing_save_bill', () => {
    expect(yaml).toContain('inventory.purchase_order_receiving_v1');
    expect(yaml).toMatch(/id: save_bill[\s\S]*po_id: \{ type: text, optional: true/);
    expect(yaml).toMatch(/id: save_bill[\s\S]*po_number: \{ type: text, optional: true, default: "", max_length: 32/);
    expect(yaml).toMatch(/id: save_bill[\s\S]*:po_id, :po_number\)/);
    expect(yaml).toMatch(/billing_save_bill\([\s\S]*p_po_id text, p_po_number text\)/);
    expect(yaml).toMatch(/insert into \{schema\}\.bills \([^)]*po_id, po_number\)[\s\S]*nullif\(p_po_id, ''\)::uuid, nullif\(p_po_number, ''\)/);
  });
});

/** Sum billed amounts the way po_matching does for multiple open bills on one PO. */
export function sumBilledForPo(bills: { amount_minor: number; status: string; currency?: string | null }[], poCurrency: string) {
  return bills
    .filter((b) => b.status !== 'void' && (b.currency ?? 'BRL') === poCurrency)
    .reduce((s, b) => s + b.amount_minor, 0);
}

describe('multiple bills on one PO', () => {
  it('matchPo uses summed billed_minor like po_matching', () => {
    const bills = [
      { amount_minor: 4_000, status: 'open', currency: 'BRL' },
      { amount_minor: 6_000, status: 'open', currency: 'BRL' },
      { amount_minor: 99_000, status: 'void', currency: 'BRL' },
    ];
    const billed = sumBilledForPo(bills, 'BRL');
    expect(billed).toBe(10_000);
    expect(matchPo({ ordered_minor: 10_000, received_minor: 10_000, billed_minor: billed })).toBe('conferido');
  });
});
describe('bills linked to a purchase order manifest', () => {
  const saveBill = yaml.match(/create or replace function \{schema\}\.billing_save_bill[\s\S]*?\$save\$;/)?.[0] ?? '';

  it('editing an open bill keeps its PO link and a paid/void bill cannot be rewritten', () => {
    expect(saveBill).toContain('insert into {schema}.bills (id, supplier, document, category, due_date, amount_minor, notes, issued_on, po_id, po_number)');
    expect(saveBill).toMatch(/on conflict \(id\) do update set[\s\S]*amount_minor = excluded\.amount_minor/);
    expect(saveBill).not.toMatch(/on conflict \(id\) do update set[\s\S]*po_id = excluded\.po_id/);
    expect(saveBill).toMatch(/where bills\.status = 'open' and bills\.deleted_at is null/);
  });

  it('voiding a linked bill keeps the row but removes it from po_matching billed_minor', () => {
    expect(yaml).toMatch(/billing_void_bill[\s\S]*set status = 'void' where id = p_id and status = 'open' and deleted_at is null/);
    const poQuery = yaml.match(/id: po_matching[\s\S]*?rate_limit:/)?.[0] ?? '';
    expect(poQuery).toContain("b.status <> 'void'");
    expect(poQuery).toContain('b.deleted_at is null');
  });

  it('pulls one bill per receipt movement so partial receipts stay separate and repeat-safe', () => {
    const receipts = yaml.match(/create or replace function \{schema\}\.billing_bill_receipts[\s\S]*?\$rcpt\$;/)?.[0] ?? '';
    expect(receipts).toContain("'rcv:' || r.movement_id");
    expect(receipts).toContain('on conflict (source_key) where source_key is not null and deleted_at is null do nothing');
    expect(receipts).toMatch(/where not exists \(select 1 from jsonb_array_elements_text\(p_reversed\)/);
    expect(receipts).toMatch(/insert into \{schema\}\.bills \([^)]*source_key, issued_on, po_id, po_number\)/);
  });

  it('shows unlinked bills without a PO match', () => {
    expect(billMatch({ po_id: null, currency: 'BRL' }, new Map())).toBeNull();
    expect(billMatch({ currency: 'BRL' }, new Map())).toBeNull();
    expect(billMatch({ po_id: 'absent', currency: 'BRL' }, new Map())).toBeNull();
  });
});

it('translates purchase order statuses', () => {
  expect(poStatusLabel('approved')).toBe('Aprovado');
  expect(poStatusLabel('partially_received')).toBe('Recebido parcialmente');
  expect(poStatusLabel('received')).toBe('Recebido');
});
