import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_MERGE_FIELDS,
  CONTACT_MERGE_FIELDS,
  accountReasons,
  contactReasons,
  defaultPicks,
  carryOver,
  groupPairs,
  importTotals,
  mergeRecords,
  pickedFromDuplicate,
  reviewImport,
  suggestMapping,
} from '../src/domain/crmDedupe';
import { daysExpired } from '../src/domain/quoteExpiry';

describe('matching', () => {
  it('matches contacts by e-mail, phone digits and accent-insensitive name', () => {
    expect(contactReasons({ email: 'A@x.com' }, { email: 'a@X.com' })).toEqual(['mesmo e-mail']);
    expect(contactReasons({ phone: '(54) 99700-1001' }, { whatsapp: '+55 54 99700-1001' })).toEqual(['mesmo telefone']);
    expect(contactReasons({ full_name: 'João  Exemplo' }, { full_name: 'joao exemplo' })).toEqual(['mesmo nome']);
    expect(contactReasons({ full_name: 'A', email: '' }, { full_name: 'B', email: '' })).toEqual([]);
  });
  it('matches companies by document and by name without the legal suffix', () => {
    expect(accountReasons({ tax_id: '11.222.333/0001-81' }, { tax_id: '11222333000181' })).toEqual(['mesmo documento']);
    expect(accountReasons({ legal_name: 'Lâmpada Modelo Ltda' }, { trade_name: 'Lampada Modelo' })).toEqual(['mesmo nome']);
    expect(accountReasons({ tax_id: '123' }, { tax_id: '123' })).toEqual([]);
  });
  it('chains pairs that share a record into one group', () => {
    const r = (id: string) => ({ id });
    const groups = groupPairs([
      { a: r('1'), b: r('2'), reasons: ['mesmo e-mail'] },
      { a: r('2'), b: r('3'), reasons: ['mesmo nome'] },
      { a: r('4'), b: r('5'), reasons: ['mesmo e-mail'] },
    ]);
    expect(groups.map((g) => g.rows.map((x) => x.id))).toEqual([['1', '2', '3'], ['4', '5']]);
    expect(groups[0].reasons).toEqual(['mesmo e-mail', 'mesmo nome']);
  });
});

describe('carry over after a merge', () => {
  const r = (id: string, phone = '') => ({ id, phone });
  it('keeps the rest of a group of three with the kept record first', () => {
    expect(carryOver([r('a'), r('b', '1'), r('c', '1')], r('a'), 'b', { phone: '1' })).toEqual([r('a', '1'), r('c', '1')]);
  });
  it('ends the group when only the pair was left', () => {
    expect(carryOver([r('a'), r('b')], r('a'), 'b', {})).toEqual([]);
  });
});

describe('import review', () => {
  const headers = ['Nome completo', 'E-mail', 'Telefone', 'Empresa', 'Obs'];
  it('suggests a mapping and ignores unknown columns', () => {
    expect(suggestMapping(headers, 'contacts')).toEqual({ 'Nome completo': 'full_name', 'E-mail': 'email', Telefone: 'phone', Empresa: 'account', Obs: null });
  });
  it('flags errors, existing duplicates and repeats inside the file', () => {
    const mapping = suggestMapping(headers, 'contacts');
    const rows = [
      { 'Nome completo': 'Ana Nova', 'E-mail': 'ana@x.com', Telefone: '', Empresa: '', Obs: '' },
      { 'Nome completo': '', 'E-mail': 'sem-nome@x.com', Telefone: '', Empresa: '', Obs: '' },
      { 'Nome completo': 'Bia', 'E-mail': 'bia@', Telefone: '', Empresa: '', Obs: '' },
      { 'Nome completo': 'Ana Nova', 'E-mail': 'ana@x.com', Telefone: '', Empresa: '', Obs: '' },
      { 'Nome completo': 'Caio', 'E-mail': 'caio@x.com', Telefone: '', Empresa: '', Obs: '' },
    ];
    // Line 6 repeats a saved contact: the server reports it (import_contact_matches).
    const review = reviewImport('contacts', rows, mapping, { 6: { id: 'c1', label: 'Caio Antigo', reasons: ['mesmo e-mail'] } });
    expect(review.map((r) => r.status)).toEqual(['ok', 'error', 'error', 'duplicate', 'duplicate']);
    expect(review[3].issues[0]).toBe('Repete a linha 2 do arquivo');
    expect(review[4].existing?.id).toBe('c1');
    expect(importTotals(review, { 6: 'update', 5: 'update' })).toEqual({ created: 1, updated: 1, skipped: 1, errors: 2 });
  });
  it('validates company documents', () => {
    const mapping = suggestMapping(['Razão social', 'CNPJ'], 'companies');
    const review = reviewImport('companies', [{ 'Razão social': 'X', CNPJ: '123' }, { 'Razão social': 'Y', CNPJ: '11.222.333/0001-81' }], mapping);
    expect(review.map((r) => r.status)).toEqual(['error', 'ok']);
  });
});

describe('company segment', () => {
  it('accepts the saved value or the label, and rejects anything else', () => {
    const mapping = suggestMapping(['Razão social', 'Segmento'], 'companies');
    const review = reviewImport('companies', [{ 'Razão social': 'A', Segmento: 'Arquitetura' }, { 'Razão social': 'B', Segmento: 'end_customer' }, { 'Razão social': 'C', Segmento: 'Foguetes' }], mapping);
    expect(review.map((r) => r.status)).toEqual(['ok', 'ok', 'error']);
    expect(review.map((r) => r.values.segment)).toEqual(['architect', 'end_customer', 'Foguetes']);
  });
});

describe('merge', () => {
  const a = { full_name: 'Clara', email: 'c@x.com', phone: null, job_title: 'Compradora' };
  const b = { full_name: 'Clara', email: 'c@x.com', phone: '(54) 1', job_title: 'Gerente' };
  it('keeps a, fills its gaps from b, and honours explicit picks', () => {
    const picks = defaultPicks(CONTACT_MERGE_FIELDS, a, b);
    expect(picks.phone).toBe('b');
    expect(picks.job_title).toBe('a');
    expect(mergeRecords(CONTACT_MERGE_FIELDS, a, b, { ...picks, job_title: 'b' })).toMatchObject({ phone: '(54) 1', job_title: 'Gerente' });
    expect(Object.keys(mergeRecords(ACCOUNT_MERGE_FIELDS, {}, {}, {}))).toHaveLength(ACCOUNT_MERGE_FIELDS.length);
    // Only values taken from the duplicate go to the server, and only when the duplicate has one.
    expect(pickedFromDuplicate(CONTACT_MERGE_FIELDS, b, { ...picks, job_title: 'b' })).toEqual({ phone: '(54) 1', job_title: 'Gerente' });
    expect(pickedFromDuplicate(CONTACT_MERGE_FIELDS, { ...b, phone: null }, picks)).toEqual({});
  });
});

describe('quote expiry', () => {
  it('counts whole days since the validity date', () => {
    const now = new Date('2026-11-26T15:00:00-03:00');
    expect(daysExpired('2026-11-20', now)).toBe(6);
    expect(daysExpired('2026-11-26', now)).toBe(0);
  });
});
