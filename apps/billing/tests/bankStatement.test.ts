import { describe, expect, it } from 'vitest';
import { parseAmountToMinor, parseBankStatement } from '../src/utils/bankStatement';

describe('parseAmountToMinor', () => {
  it('parses BR and US formats without float drift', () => {
    expect(parseAmountToMinor('R$ 1.234,56')).toBe(123456);
    expect(parseAmountToMinor('-1.234,56')).toBe(-123456);
    expect(parseAmountToMinor('1234.56')).toBe(123456);
    expect(parseAmountToMinor('1,234.56')).toBe(123456);
    expect(parseAmountToMinor('(123,45)')).toBe(-12345);
    expect(parseAmountToMinor('0,99-')).toBe(-99);
  });
});

describe('parseBankStatement CSV', () => {
  it('parses semicolon CSV with BOM, accents and BR amounts', () => {
    const csv = '\uFEFFData;Descrição;Valor\n01/12/2026;PIX Hotel São Paulo;R$ 2.312,00\n02/12/2026;Tarifa;0,00\n03/12/2026;Outro;1,00';
    const { lines, errors } = parseBankStatement(csv);
    expect(errors.some((e) => e.includes('Linha 3'))).toBe(false);
    expect(lines).toHaveLength(2);
    expect(lines[0].date).toBe('2026-12-01');
    expect(lines[0].amount_minor).toBe(231200);
    expect(lines[0].currency).toBe('BRL');
    expect(lines[0].dedupe_key.length).toBeLessThanOrEqual(240);
  });

  it('parses comma-delimited international CSV', () => {
    const csv = 'date,description,amount\n2026-05-10,Wire transfer,1234.56\n';
    const { lines } = parseBankStatement(csv);
    expect(lines).toHaveLength(1);
    expect(lines[0].amount_minor).toBe(123456);
  });

  it('parses separate crédito and débito columns', () => {
    const csv = 'Data;Histórico;Crédito;Débito\n10/10/2026;Entrada;;500,00\n11/10/2026;Saída;100,00;\n';
    const { lines } = parseBankStatement(csv);
    expect(lines.map((l) => l.amount_minor)).toEqual([-50000, 10000]);
  });

  it('reports parse errors for bad rows', () => {
    const csv = 'data,description,valor\nxx/xx/2026,x,abc\n2026-01-01,ok,10\n';
    const { lines, errors } = parseBankStatement(csv);
    expect(lines).toHaveLength(1);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('keeps dedupe_key stable on re-parse and distinguishes identical same-day lines', () => {
    const csv = 'data;description;valor\n15/01/2026;Same;100,00\n15/01/2026;Same;100,00\n';
    const a = parseBankStatement(csv);
    const b = parseBankStatement(csv);
    expect(a.lines[0].dedupe_key).toBe(b.lines[0].dedupe_key);
    expect(a.lines[0].dedupe_key).not.toBe(a.lines[1].dedupe_key);
  });
});

describe('parseBankStatement OFX', () => {
  it('parses SGML-style OFX', () => {
    const ofx = `OFXHEADER:100
<OFX>
<BANKMSGSRSV1>
<STMTTRN>
<DTPOSTED>20251215
<TRNAMT>2890.00
<FITID>abc-1
<MEMO>Pagamento NF
</STMTTRN>
</BANKMSGSRSV1>
</OFX>`;
    const { lines } = parseBankStatement(ofx);
    expect(lines).toHaveLength(1);
    expect(lines[0].fitid).toBe('abc-1');
    expect(lines[0].date).toBe('2025-12-15');
    expect(lines[0].amount_minor).toBe(289000);
  });

  it('parses XML-style OFX fragment', () => {
    const ofx = `<OFX><STMTTRN><DTPOSTED>20260101</DTPOSTED><TRNAMT>-42,50</TRNAMT><FITID>x1</FITID><NAME>Fornecedor</NAME></STMTTRN></OFX>`;
    const { lines } = parseBankStatement(ofx);
    expect(lines[0].amount_minor).toBe(-4250);
    expect(lines[0].description).toContain('Fornecedor');
  });
});
describe('rejects ambiguous or impossible input', () => {
  it('rejects 3+ fraction digits that are not a thousands group', () => {
    expect(parseAmountToMinor('1234.567')).toBeNull();
    expect(parseAmountToMinor('1.234')).toBe(123400);
  });
  it('reports impossible calendar dates per row instead of passing them on', () => {
    const r = parseBankStatement('Data;Descrição;Valor\n31/02/2026;X;10,00\n01/03/2026;Y;5,00');
    expect(r.lines.map((l) => l.date)).toEqual(['2026-03-01']);
    expect(r.errors).toHaveLength(1);
  });
  it('rejects OFX in another currency', () => {
    const ofx = '<OFX><CURDEF>USD<STMTTRN><DTPOSTED>20260110<TRNAMT>-1.00<FITID>1<MEMO>x</STMTTRN></OFX>';
    expect(parseBankStatement(ofx).lines).toEqual([]);
  });
});
