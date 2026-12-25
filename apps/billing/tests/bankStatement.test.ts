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

  it('accepts signs around the currency symbol and leading plus', () => {
    expect(parseAmountToMinor('R$ -1.234,56')).toBe(-123456);
    expect(parseAmountToMinor('-R$ 1.234,56')).toBe(-123456);
    expect(parseAmountToMinor('R$ (10,00)')).toBe(-1000);
    expect(parseAmountToMinor('+R$ 10,00')).toBe(1000);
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
    expect(a.lines.map((l) => l.dedupe_key)).toEqual(b.lines.map((l) => l.dedupe_key));
    expect(a.lines[0].dedupe_key).not.toBe(a.lines[1].dedupe_key);
    expect(a.lines[0].dedupe_key).toBe('|2026-01-15|10000|same|0');
  });

  it('handles mixed signs, zero rows and ambiguous credit/debit rows', () => {
    const csv =
      'Data;Histórico;Crédito;Débito\n' +
      '10/10/2026;Zero;0,00;0,00\n' +
      '11/10/2026;Ambos;10,00;20,00\n' +
      '12/10/2026;Entrada;;1.234,56\n' +
      '13/10/2026;Saída;99,90;\n';
    const { lines, errors } = parseBankStatement(csv);
    expect(lines.map((l) => [l.date, l.amount_minor])).toEqual([
      ['2026-10-12', -123456],
      ['2026-10-13', 9990],
    ]);
    expect(errors).toEqual(['Linha 3: crédito e débito preenchidos na mesma linha.']);
  });

  it('reports accurate line numbers after blank and malformed rows', () => {
    const csv = [
      'data;description;valor',
      '01/01/2026;ok;10,00',
      '',
      '02/01/2026;"quebrado;20,00',
      '03/01/2026;ruim;abc',
      '04/01/2026;bom;30,00',
    ].join('\n');
    const { lines, errors } = parseBankStatement(csv);
    expect(lines.map((l) => l.description)).toEqual(['ok', 'bom']);
    expect(errors).toEqual([
      'Linha 4: aspas não fechadas.',
      'Linha 5: valor inválido.',
    ]);
  });

  it('reports a missing header instead of importing garbage', () => {
    const { lines, errors } = parseBankStatement('foo;bar\n1;2');
    expect(lines).toEqual([]);
    expect(errors).toEqual(['Cabeçalho CSV não reconhecido (data, descrição e valor).']);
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

  it('parses BR-grouped OFX amounts and keeps BR decimal signs', () => {
    const ofx = `<OFX><CURDEF>BRL
<STMTTRN><DTPOSTED>20260101<TRNAMT>1.234,56<FITID>a1<MEMO>Entrada</STMTTRN>
<STMTTRN><DTPOSTED>20260102<TRNAMT>-1.234,56<FITID>a2<MEMO>Saída</STMTTRN></OFX>`;
    const { lines, errors } = parseBankStatement(ofx);
    expect(errors).toEqual([]);
    expect(lines.map((l) => l.amount_minor)).toEqual([123456, -123456]);
  });

  it('dedupes re-imported OFX by FITID + date + amount + normalized memo', () => {
    const ofx = `<OFX>
<STMTTRN><DTPOSTED>20260101<TRNAMT>10.00<FITID>same-1<MEMO>PIX Hotel São Paulo</STMTTRN>
<STMTTRN><DTPOSTED>20260101<TRNAMT>10.00<FITID>same-1<MEMO>PIX Hotel São Paulo</STMTTRN>
</OFX>`;
    const a = parseBankStatement(ofx);
    const b = parseBankStatement(ofx);
    expect(a.lines.map((l) => l.dedupe_key)).toEqual(b.lines.map((l) => l.dedupe_key));
    expect(a.lines[0].dedupe_key).not.toBe(a.lines[1].dedupe_key);
    const renamed = parseBankStatement(ofx.replace('São Paulo', 'SAO PAULO'));
    expect(renamed.lines[0].dedupe_key).toBe(a.lines[0].dedupe_key);
  });

  it('keeps occurrence suffix when a long FITID key is trimmed to 240 chars', () => {
    const fitid = 'F'.repeat(220);
    const ofx = `<OFX>
<STMTTRN><DTPOSTED>20260101<TRNAMT>10.00<FITID>${fitid}<MEMO>Same</STMTTRN>
<STMTTRN><DTPOSTED>20260101<TRNAMT>10.00<FITID>${fitid}<MEMO>Same</STMTTRN>
</OFX>`;
    const { lines } = parseBankStatement(ofx);
    expect(lines.map((l) => l.dedupe_key.length)).toEqual([240, 240]);
    expect(lines[0].dedupe_key).not.toBe(lines[1].dedupe_key);
    expect(lines[0].dedupe_key.endsWith('|0')).toBe(true);
    expect(lines[1].dedupe_key.endsWith('|1')).toBe(true);
  });

  it('reports malformed OFX transactions without dropping the valid ones', () => {
    const ofx = `<OFX><CURDEF>BRL
<STMTTRN><DTPOSTED>20260101<TRNAMT>oops<FITID>bad1<MEMO>Bad</STMTTRN>
<STMTTRN><DTPOSTED>20260230<TRNAMT>5.00<FITID>bad2<MEMO>Bad date</STMTTRN>
<STMTTRN><DTPOSTED>20260103<TRNAMT>15.50<FITID>ok3<MEMO>Ok</STMTTRN></OFX>`;
    const { lines, errors } = parseBankStatement(ofx);
    expect(lines.map((l) => l.fitid)).toEqual(['ok3']);
    expect(lines[0].amount_minor).toBe(1550);
    expect(errors).toEqual([
      'Lançamento OFX 1: valor inválido.',
      'Lançamento OFX 2: data inválida.',
    ]);
  });

  it('routes malformed .ofx files to the OFX parser', () => {
    const r = parseBankStatement('not an ofx file', 'extrato.ofx');
    expect(r.lines).toEqual([]);
    expect(r.errors).toEqual(['Arquivo OFX não reconhecido.']);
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
