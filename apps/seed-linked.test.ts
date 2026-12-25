import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { matchPo } from './billing/src/domain/threeWayMatch.ts';
import { agingBucket, addDaysIso } from './billing/src/domain/cashAging.ts';
import { render, specs } from '../scripts/gen-seeds.ts';
import * as f from './seed-fixture.ts';

const has = <T>(rows: T[], pick: (r: T) => unknown, v: unknown) => rows.some((r) => pick(r) === v);

describe('linked demo fixture: foreign refs resolve', () => {
  it('orders, quotes and opportunities point at real accounts, contacts and campaigns', () => {
    for (const o of f.orders) {
      expect(has(f.accounts, (a) => a.n, o.acc), `order ${o.n} account`).toBe(true);
      if (o.quote) expect(f.quotes.find((q) => q.n === o.quote)?.acc, `order ${o.n} quote account`).toBe(o.acc);
      if (o.campaign) expect(has(f.campaigns, (c) => c.n, o.campaign)).toBe(true);
      for (const l of o.lines) expect(f.product(l.code), `${l.code} product`).toBeTruthy();
    }
    for (const q of f.quotes) {
      expect(has(f.opps, (x) => x.n, q.opp)).toBe(true);
      expect(has(f.contacts, (c) => c.n, q.contact)).toBe(true);
    }
    for (const op of f.opps) {
      expect(has(f.accounts, (a) => a.n, op.acc)).toBe(true);
      expect(has(f.contacts, (c) => c.n, op.contact)).toBe(true);
    }
    for (const l of f.leads) if (l.campaign) expect(has(f.campaigns, (c) => c.n, l.campaign)).toBe(true);
  });

  it('every product exists in Inventory under the same SKU', () => {
    for (const p of f.products) expect(f.itemBySku(p.code), p.code).toBeTruthy();
    const skus = f.items.map((i) => i.sku);
    expect(new Set(skus).size).toBe(skus.length);
  });

  it('reservations, shortages and work orders reference confirmed order lines', () => {
    const { reservations, shortages } = f.allocate();
    for (const r of [...reservations, ...shortages]) {
      const o = f.orders[r.order - 1];
      expect(f.isConfirmed(o), `order ${r.order} confirmed`).toBe(true);
      expect(o.lines[r.line - 1], `order ${r.order} line ${r.line}`).toBeTruthy();
      expect(f.itemBySku(r.sku)).toBeTruthy();
    }
    for (const w of f.workOrders) {
      expect(f.isConfirmed(f.orders[w.order - 1]), `wo ${w.n}`).toBe(true);
      expect(f.orders[w.order - 1].lines[w.line - 1]).toBeTruthy();
    }
  });

  it('shipment lines never exceed the order line quantity and only exist for shipped-or-later work', () => {
    const shipped = new Map<string, number>();
    for (const s of f.shipments) {
      const o = f.orders[s.order - 1];
      expect(f.isConfirmed(o)).toBe(true);
      for (const [ln, q] of s.lines) {
        expect(o.lines[ln - 1], `shipment ${s.n} line ${ln}`).toBeTruthy();
        const k = `${s.order}:${ln}`;
        shipped.set(k, (shipped.get(k) ?? 0) + q);
        expect(shipped.get(k)!).toBeLessThanOrEqual(o.lines[ln - 1].qty);
      }
    }
    for (const o of f.orders.filter((x) => x.status === 'shipped' || x.status === 'delivered' || x.status === 'closed')) {
      o.lines.forEach((l, i) => expect(shipped.get(`${o.n}:${i + 1}`), `order ${o.n} line ${i + 1} fully shipped`).toBe(l.qty));
    }
  });

  it('invoices cover shipped orders, and the installments add up to the order total', () => {
    for (const i of f.invoices) {
      const o = f.orders[i.order - 1];
      expect(['shipped', 'delivered', 'closed']).toContain(o.status);
      expect(f.installmentAmounts(i).reduce((a, b) => a + b, 0)).toBe(f.sum(o.lines));
      expect(f.invoiceTotal(i)).toBe(f.orderTotal(o));
      for (const n of i.installments) expect(n.due).toBeGreaterThan(i.issued);
    }
  });

  it('demo invoices cover all billing aging buckets on both sides', () => {
    const today = '2026-06-15';
    const due = (offset: number) => addDaysIso(today, offset);
    const ar = [
      ...f.invoices.flatMap((i) => i.installments.filter((x) => x.paidDay === null).map((x) => agingBucket(due(x.due), today))),
      ...f.legacyInvoices.flatMap((i) => i.installments.filter((x) => x.paidDay === null).map((x) => agingBucket(due(x.due), today))),
    ];
    const ap = f.demoBills.filter((b) => b.status === 'open' && b.approval === 'approved').map((b) => agingBucket(due(b.dueDay), today));
    for (const bucket of ['a_vencer', '1_30', '31_60', '61_90', '90_plus'] as const) {
      expect(ar, `AR ${bucket}`).toContain(bucket);
      expect(ap, `AP ${bucket}`).toContain(bucket);
    }
    expect(new Set(f.legacyInvoices.map((i) => i.n)).size).toBe(f.legacyInvoices.length);
  });

  it('conversations link a contact that belongs to the same account', () => {
    for (const c of f.conversations) {
      const ct = f.contacts.find((x) => x.n === c.contact)!;
      expect(ct.links.some(([a]) => a === c.acc), `conversation ${c.n}`).toBe(true);
      expect(f.opps.find((o) => o.n === c.opp)?.acc).toBe(c.acc);
    }
  });
});

describe('linked demo fixture: numbers agree across apps', () => {
  it('marketing metrics add up to the fixture leads, spend and confirmed orders per campaign', () => {
    const rows = f.metrics();
    for (const c of f.campaigns) {
      const mine = rows.filter((r) => r.campaign === c.n);
      expect(mine.reduce((s, r) => s + r.leads, 0), `campaign ${c.n} leads`).toBe(f.campaignLeads(c.n));
      expect(mine.reduce((s, r) => s + r.spend, 0), `campaign ${c.n} spend`).toBe(c.spent);
      expect(mine.reduce((s, r) => s + r.orders, 0), `campaign ${c.n} orders`).toBe(f.orders.filter((o) => o.campaign === c.n && f.isConfirmed(o)).length);
    }
    expect(rows.reduce((s, r) => s + r.leads, 0)).toBeLessThanOrEqual(f.leads.length);
  });

  it('flags three low-stock SKUs and PO receipts reconcile with on-hand targets', () => {
    const low = f.components.filter((i) => i.min > i.onHand).map((i) => i.sku).sort();
    expect(low).toEqual(['CX-EXP', 'DV-ANT', 'LG-CUSN10']);
    for (const [sku, received] of Object.entries(f.poReceiptQtyBySku)) {
      const item = f.itemBySku(sku);
      expect(f.openingBalanceQty(item) + (received as number)).toBe(item.onHand);
    }
  });

  it('demo PO bills use the same three-way match rule as billing', () => {
    for (const bill of f.demoBills.filter((b) => b.poDraft != null)) {
      const po = f.demoPurchaseOrders.find((p) => p.draft === bill.poDraft)!;
      const status = matchPo({ ordered_minor: f.poOrderedMinor(po), received_minor: f.poReceivedMinor(po), billed_minor: bill.amount });
      if (bill.n === 1) expect(status).toBe('parcial');
      if (bill.n === 2) expect(status).toBe('conferido');
      if (bill.n === 3) expect(status).toBe('divergencia');
    }
  });

  it('demo bank credits match the overdue installment and invoice 3 net of credit note', () => {
    const txs = f.demoBankTransactions();
    const inst2 = f.installmentAmounts(f.invoices[1])[1];
    expect(txs.find((t) => t.n === 1)?.amount).toBe(inst2);
    expect(txs.find((t) => t.n === 2)?.amount).toBe(f.invoice3OpenAfterCredit());
  });

  it('dates are causal: lead < quote < order < confirmed < production < shipment < invoice < payment', () => {
    for (const o of f.orders) {
      if (o.quote) expect(f.quotes[o.quote - 1].day).toBeLessThanOrEqual(o.created);
      if (o.confirmed !== null) expect(o.confirmed).toBeGreaterThanOrEqual(o.created);
      for (const w of f.workOrders.filter((x) => x.order === o.n)) {
        if (w.releaseDay !== null) expect(w.releaseDay).toBeGreaterThanOrEqual(o.confirmed!);
        if (w.startDay !== null && w.releaseDay !== null) expect(w.startDay).toBeGreaterThanOrEqual(w.releaseDay);
        if (w.endDay !== null && w.startDay !== null) expect(w.endDay).toBeGreaterThanOrEqual(w.startDay);
      }
      for (const s of f.shipments.filter((x) => x.order === o.n)) {
        expect(s.createdDay).toBeGreaterThanOrEqual(o.confirmed!);
        if (s.shippedDay !== null) expect(s.shippedDay).toBeGreaterThanOrEqual(s.createdDay);
        if (s.deliveredDay !== null) expect(s.deliveredDay).toBeGreaterThanOrEqual(s.shippedDay!);
        expect(s.shippedDay ?? s.createdDay).toBeLessThanOrEqual(0);
      }
    }
    for (const i of f.invoices) {
      const firstShip = Math.min(...f.shipments.filter((s) => s.order === i.order).map((s) => s.shippedDay ?? 1));
      expect(i.issued).toBeGreaterThanOrEqual(firstShip);
      for (const n of i.installments) if (n.paidDay !== null) {
        expect(n.paidDay).toBeGreaterThan(i.issued);
        expect(n.paidDay).toBeLessThanOrEqual(0);
      }
    }
  });
});

describe('generated yaml is in sync with the fixture', () => {
  for (const spec of specs) {
    it(`${spec.file}/flutics.yaml matches the generator (run node scripts/gen-seeds.ts)`, () => {
      const src = readFileSync(new URL(`./${spec.file}/flutics.yaml`, import.meta.url), 'utf8');
      expect(render(spec, src) === src).toBe(true);
    });
  }
});
