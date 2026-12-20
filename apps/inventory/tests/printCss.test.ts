import { describe, expect, it } from 'vitest';
import { invPrintCss } from '../src/layout/printCss';

describe('invPrintCss', () => {
  it('defines print page rules and hides chrome', () => {
    const css = invPrintCss('inv-root');
    expect(css).toContain('@media print');
    expect(css).toContain('@page');
    expect(css).toContain('.ant-btn');
    expect(css).toContain('.inv-root aside');
  });
});