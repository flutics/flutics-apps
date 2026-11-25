import { describe, expect, it } from 'vitest';
import { buildSimplePdf } from '../src/utils/pdf';

describe('buildSimplePdf', () => {
  it('emits PDF header', () => {
    const bytes = buildSimplePdf('Título', ['A'], [['1']]);
    const text = new TextDecoder().decode(bytes);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('%%EOF');
  });
});