import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';
import { contractApi, exposureByQuarter, toContracts, type ContractRow, type RadarRow } from './model';

const row = (p: Partial<ContractRow>): ContractRow => ({
  id: 'c1', title: 'Aço', subtitle: null, stage: 'vigente', owner: null, owner_name: null, due_date: null, amount_minor: '1000', progress: 0,
  flag: 'normal', custom: null, counterparty: 'Acme', kind: 'supply', start_date: null, end_date: null, auto_renew: false, notice_days: 0, risk: 'low', ...p,
});

describe('contract mapping', () => {
  it('maps a row to a board item and reads bigint strings', () => {
    const i = contractApi.toItem(row({ amount_minor: '48000000', flag: 'high', owner: 'u1', owner_name: 'Ana' }));
    expect(i).toMatchObject({ title: 'Aço · Acme', amount: 48000000, flag: 'high', owner: 'Ana', ownerId: 'u1' });
  });

  it('builds create arguments with an idempotency key', () => {
    const a = contractApi.createArgs({ id: 'n', title: 'X', stage: 'rascunho', due: '2026-01-01', amount: 5 }, 'u1');
    expect(a).toMatchObject({ title: 'X', stage: 'rascunho', owner: 'u1', due_date: '2026-01-01', amount_minor: 5 });
    expect(a.client_ref).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('leaves the owner out of a patch that does not touch it', () => {
    expect(contractApi.patchArgs({ due: '2026-02-01' })).not.toHaveProperty('owner');
  });

  it('drops contracts of kind other from the radar', () => {
    const r = (kind: RadarRow['kind']): RadarRow => ({ id: kind, title: 't', counterparty: null, kind, days_left: 5, notice_days: 0, auto_renew: false, risk: 'low', amount_minor: 0 });
    expect(toContracts([r('nda'), r('other')]).map((c) => c.id)).toEqual(['nda']);
  });
});

describe('exposureByQuarter', () => {
  const today = dayjs('2026-12-06');
  it('counts a contract in every quarter it is in force at the quarter end', () => {
    const q = exposureByQuarter([row({ start_date: '2026-02-01', end_date: '2026-11-10', amount_minor: 100 })], 4, today);
    expect(q.map((x) => [x.label, x.value])).toEqual([['T1/26', 100], ['T2/26', 100], ['T3/26', 100], ['T4/26', 0]]);
  });

  it('ignores drafts and contracts with no start date', () => {
    const q = exposureByQuarter([row({ stage: 'rascunho', start_date: '2026-01-01' }), row({ start_date: null })], 2, today);
    expect(q.every((x) => x.value === 0)).toBe(true);
  });
});
