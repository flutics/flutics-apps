import { describe, expect, it } from 'vitest';
import { billingPrintCss } from '../src/layout/printCss';

describe('billingPrintCss', () => {
  it('defines print page rules', () => {
    const css = billingPrintCss();
    expect(css).toContain('@media print');
    expect(css).toContain('@page');
  });
});