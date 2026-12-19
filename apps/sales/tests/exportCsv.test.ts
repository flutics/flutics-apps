import { describe, expect, it } from 'vitest';
import { csvText } from '../src/utils/exportCsv';

describe('exportCsv', () => {
  it('adds BOM, pt-BR numbers, quoting and formula neutralisation', () => {
    const csv = csvText(['Col', 'Valor'], [['a;b', 1234.5], ['=hack', '+cmd'], ['plain', -2]]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"a;b"');
    expect(csv).toContain('1234,5');
    expect(csv).toContain("'=hack");
    expect(csv).toContain("'+cmd");
    expect(csv).toContain(';-2');
  });

  it('handles empty rows', () => {
    expect(csvText(['A'], [])).toBe('\uFEFFA');
  });
});