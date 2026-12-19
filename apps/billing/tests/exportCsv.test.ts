import { describe, expect, it } from 'vitest';
import { csvText } from '../src/utils/exportCsv';

describe('exportCsv', () => {
  it('adds BOM, pt-BR numbers, quoting and formula neutralisation', () => {
    const csv = csvText(['Col', 'Valor'], [['"x"', 99.1], ['@foo'], ['\nline', 0]]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('99,1');
    expect(csv).toContain("'@foo");
    expect(csv).toContain('"\"x\""');
  });

  it('handles empty rows', () => {
    expect(csvText(['N'], [])).toBe('\uFEFFN');
  });
});