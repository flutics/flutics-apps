import { describe, expect, it } from 'vitest';
import { blankToNull, friendlyError, fromMinor, parseCsv, toCsv, toMinor } from '../src/flutics-ui/format';
import { lineTotalMinor, netUnitMinor, schedule } from '../src/domain/aging';

describe('money', () => {
  it('converts between typed amounts and minor units without float drift', () => {
    expect(toMinor(19.99)).toBe(1999);
    expect(toMinor(0.29)).toBe(29);
    expect(toMinor(1500, 'JPY')).toBe(1500);
    expect(fromMinor(1999)).toBe(19.99);
  });
  it('rounds a line the way the server does', () => {
    expect(lineTotalMinor(3, 1000)).toBe(3000);
    expect(lineTotalMinor(1.005, 1000)).toBe(1005);
  });
});

describe('billing a Sales line', () => {
  it('keeps the Sales discount', () => {
    expect(netUnitMinor({ order_qty: 3, unit_price_minor: 10000, line_total_minor: 27000 })).toBe(9000);
  });
});

describe('schedule', () => {
  it('splits the total and clamps short months', () => {
    expect(schedule(100, 3, '2027-01-31')).toEqual([
      { seq: 1, due_date: '2027-01-31', amount_minor: 34 },
      { seq: 2, due_date: '2027-02-28', amount_minor: 33 },
      { seq: 3, due_date: '2027-03-31', amount_minor: 33 },
    ]);
  });
});

describe('form values', () => {
  it('turns blanks into null so edits can clear a field', () => {
    expect(blankToNull({ a: '  ', b: ' x ', c: 0, d: false, e: undefined })).toEqual({ a: null, b: 'x', c: 0, d: false, e: null });
  });
  it('explains permission and duplicate failures', () => {
    expect(friendlyError({ status: 403 })).toContain('permissão');
    expect(friendlyError({ message: 'duplicate key value violates unique constraint' })).toContain('Já existe');
  });
});

describe('CSV', () => {
  it('neutralises formulas but keeps numbers', () => {
    expect(toCsv(['a', 'b'], [['=1+1', -5]])).toBe('\uFEFFa;b\r\n\'=1+1;-5');
  });
  it('reads quoted cells with either separator', () => {
    expect(parseCsv('Nome,CNPJ\r\n"Acme, Ltda","1""2"\r\n\r\n')).toEqual([{ nome: 'Acme, Ltda', cnpj: '1"2' }]);
    expect(parseCsv('nome;cnpj\nA;1')).toEqual([{ nome: 'A', cnpj: '1' }]);
  });
});
