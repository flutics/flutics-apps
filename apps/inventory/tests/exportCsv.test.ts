import { describe, expect, it } from 'vitest';
import { csvText } from '../src/utils/exportCsv';

describe('exportCsv', () => {
  it('adds BOM, pt-BR numbers, quoting and formula neutralisation', () => {
    const csv = csvText(['SKU', 'Qtd'], [['IT-1', 10.5], ['=x'], ['a"bc\r\n']]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('10,5');
    expect(csv).toContain("'=x");
    expect(csv).toContain('"a""bc');
  });

  it('handles empty rows', () => {
    expect(csvText(['H'], [])).toBe('\uFEFFH');
  });
});