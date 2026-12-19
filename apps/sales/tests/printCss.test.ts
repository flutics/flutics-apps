import { describe, expect, it } from 'vitest';
import { salesPrintCss } from '../src/layout/printCss';

describe('salesPrintCss', () => {
  it('defines print page rules', () => {
    const css = salesPrintCss();
    expect(css).toContain('@media print');
    expect(css).toContain('@page');
  });
});