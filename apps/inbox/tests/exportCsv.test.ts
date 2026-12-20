import { describe, expect, it } from 'vitest';
import { csvText } from '../src/utils/exportCsv';

describe('exportCsv', () => {
  it('adds BOM, semicolon delimiter, CRLF, quoting and formula neutralisation', () => {
    const csv = csvText(['Col', 'Valor'], [['a;b"c', 'x'], ['@foo'], ['\nline'], ['+sum'], ['-1'], ['=1+1']]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv.split('\r\n')).toHaveLength(7);
    expect(csv.includes('Col;Valor')).toBe(true);
    expect(csv).toContain('"a;b""c"');
    expect(csv).toContain("'@foo");
    expect(csv).toContain("'+sum");
    expect(csv).toContain("'-1");
    expect(csv).toContain("'=1+1");
    expect(csv).toContain('"\nline"');
  });

  it('handles empty rows', () => {
    expect(csvText(['N'], [])).toBe('\uFEFFN');
  });
});