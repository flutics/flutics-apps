import { describe, expect, it } from 'vitest';
import { eligibleTargets, suggestMatches, type MatchTarget } from '../src/domain/bankMatch';

const targets: MatchTarget[] = [
  {
    kind: 'invoice',
    id: 'inv-partial',
    label: 'NF-1',
    counterparty: 'Hotel Aurora',
    due_date: '2026-12-20',
    open_minor: 50000,
    currency: 'BRL',
  },
  {
    kind: 'invoice',
    id: 'inv-exact',
    label: 'NF-2',
    counterparty: 'Hotel Aurora',
    due_date: '2026-12-18',
    open_minor: 30000,
    currency: 'BRL',
  },
  {
    kind: 'invoice',
    id: 'inv-low',
    label: 'NF-3',
    counterparty: 'Outro',
    due_date: '2026-12-10',
    open_minor: 10000,
    currency: 'BRL',
  },
  {
    kind: 'supplier_bill',
    id: 'bill-1',
    label: 'DOC-1',
    counterparty: 'Energia Sul',
    due_date: '2026-12-15',
    open_minor: 42000,
    currency: 'BRL',
  },
  {
    kind: 'supplier_bill',
    id: 'bill-wrong',
    label: 'DOC-2',
    counterparty: 'Outro',
    due_date: '2026-12-15',
    open_minor: 50000,
    currency: 'BRL',
  },
];

describe('suggestMatches', () => {
  const inLine = {
    amount_minor: 30000,
    currency: 'BRL',
    transaction_date: '2026-12-19',
    description: 'PIX Hotel Aurora pagamento',
  };

  it('ranks exact balance first and filters direction', () => {
    const scored = suggestMatches(inLine, targets);
    expect(scored[0].id).toBe('inv-exact');
    expect(scored.every((s) => s.kind === 'invoice')).toBe(true);
  });

  it('excludes invoice overpayment candidates', () => {
    const over = { ...inLine, amount_minor: 40000 };
    const scored = suggestMatches(over, targets);
    expect(scored.some((s) => s.id === 'inv-low')).toBe(false);
    expect(scored.some((s) => s.id === 'inv-partial')).toBe(true);
  });

  it('uses name and due date for tie-break among partials', () => {
    const partial = { ...inLine, amount_minor: 20000 };
    const scored = suggestMatches(partial, targets);
    expect(scored.length).toBeGreaterThan(1);
    expect(scored[0].score).toBeGreaterThanOrEqual(scored[1].score);
  });

  it('requires exact open_minor for supplier bills', () => {
    const out = {
      amount_minor: -42000,
      currency: 'BRL',
      transaction_date: '2026-12-16',
      description: 'Energia Sul',
    };
    const scored = suggestMatches(out, targets);
    expect(scored).toHaveLength(1);
    expect(scored[0].id).toBe('bill-1');
  });
});

describe('eligibleTargets', () => {
  it('lists invoice targets with open >= abs(amount)', () => {
    const list = eligibleTargets(
      { amount_minor: 20000, currency: 'BRL', transaction_date: '2026-01-01', description: '' },
      targets,
    );
    expect(list.map((t) => t.id).sort()).toEqual(['inv-exact', 'inv-partial'].sort());
  });
});