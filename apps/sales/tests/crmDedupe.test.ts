import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_MERGE_FIELDS,
  CONTACT_MERGE_FIELDS,
  accountReasons,
  contactReasons,
  defaultPicks,
  duplicateGroups,
  findContactMatches,
  importTotals,
  mergeRecords,
  reviewImport,
  suggestMapping,
} from '../src/domain/crmDedupe';
import { daysExpired, quoteStatus } from '../src/domain/quoteExpiry';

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
  it('ignores the record being edited', () => {
    const rows = [{ id: '1', email: 'a@x.com' }, { id: '2', email: 'a@x.com' }];
    expect(findContactMatches({ email: 'a@x.com' }, rows, '1').map((m) => m.row.id)).toEqual(['2']);
  });
  it('chains matches into one group', () => {
    const rows = [
      { id: '1', email: 'a@x.com', full_name: 'Ana' },
      { id: '2', email: 'a@x.com', full_name: 'Ana B' },
      { id: '3', email: 'z@x.com', full_name: 'ana b' },
      { id: '4', email: 'q@x.com', full_name: 'Outra' },
    ];
    const groups = duplicateGroups(rows, contactReasons);
    expect(groups).toHaveLength(1);
    expect(groups[0].rows.map((r) => r.id)).toEqual(['1', '2', '3']);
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
    const review = reviewImport('contacts', rows, mapping, [{ id: 'c1', full_name: 'Caio Antigo', email: 'CAIO@x.com' }]);
    expect(review.map((r) => r.status)).toEqual(['ok', 'error', 'error', 'duplicate', 'duplicate']);
    expect(review[3].issues[0]).toBe('Repete a linha 2 do arquivo');
    expect(review[4].existing?.id).toBe('c1');
    expect(importTotals(review, { 6: 'update', 5: 'update' })).toEqual({ created: 1, updated: 1, skipped: 1, errors: 2 });
  });
  it('validates company documents', () => {
    const mapping = suggestMapping(['Razão social', 'CNPJ'], 'companies');
    const review = reviewImport('companies', [{ 'razão social': 'X', cnpj: '123' }, { 'razão social': 'Y', cnpj: '11.222.333/0001-81' }].map((r) => ({ 'Razão social': r['razão social'], CNPJ: r.cnpj })), mapping, []);
    expect(review.map((r) => r.status)).toEqual(['error', 'ok']);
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
  });
});

describe('quote expiry', () => {
  const now = new Date('2026-11-26T15:00:00-03:00');
  it('expires only sent quotes past their date', () => {
    expect(quoteStatus('sent', '2026-11-25', now)).toBe('expired');
    expect(quoteStatus('sent', '2026-11-26', now)).toBe('sent');
    expect(quoteStatus('declined', '2026-11-01', now)).toBe('declined');
    expect(quoteStatus('sent', null, now)).toBe('sent');
    expect(daysExpired('2026-11-20', now)).toBe(6);
  });
});
