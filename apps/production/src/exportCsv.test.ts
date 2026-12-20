import { describe, expect, it } from 'vitest';
import { csvText } from './exportCsv';
import { PRINT_CSS } from './PrintSheet';

describe('exportCsv', () => {
  it('adds UTF-8 BOM', () => {
    expect(csvText(['A'], [['x']]).startsWith('\uFEFF')).toBe(true);
  });

  it('quotes cells containing semicolons', () => {
    expect(csvText(['C'], [['a;b']])).toContain('"a;b"');
  });

  it('doubles quotes inside quoted cells', () => {
    expect(csvText(['C'], [['say "hi"']])).toContain('"say ""hi"""');
  });

  it('quotes cells with newlines', () => {
    expect(csvText(['C'], [['line\nnext']])).toContain('"line\nnext"');
  });

  it('neutralises formula prefixes on strings', () => {
    const csv = csvText(['F'], [['=1+1'], ['+sum'], ['-bad'], ['@cmd']]);
    expect(csv).toContain("'=1+1");
    expect(csv).toContain("'+sum");
    expect(csv).toContain("'-bad");
    expect(csv).toContain("'@cmd");
  });

  it('renders null and undefined cells as empty', () => {
    expect(csvText(['A', 'B'], [[null, undefined]])).toBe('\uFEFFA;B\r\n;');
  });
});

describe('PrintSheet PRINT_CSS', () => {
  it('includes print page rules', () => {
    expect(PRINT_CSS).toContain('@media print');
    expect(PRINT_CSS).toContain('@page');
  });
});