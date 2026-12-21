import { describe, expect, it } from 'vitest';
import {
  frequencyLabel,
  isTemplateDue,
  parseTemplateLines,
  templateTotalMinor,
  templateRunKey,
} from '../src/utils/recurringTemplates';

describe('recurringTemplates', () => {
  it('labels frequency in pt-BR', () => {
    expect(frequencyLabel('monthly')).toBe('Mensal');
    expect(frequencyLabel('quarterly')).toBe('Trimestral');
    expect(frequencyLabel('yearly')).toBe('Anual');
  });

  it('parses lines from JSON string or array', () => {
    const lines = [{ description: 'x', qty: 2, unit_price_minor: 100 }];
    expect(parseTemplateLines(lines)).toEqual(lines);
    expect(parseTemplateLines(JSON.stringify(lines))).toEqual(lines);
    expect(parseTemplateLines('not-json')).toEqual([]);
  });

  it('sums line totals like the server', () => {
    expect(templateTotalMinor([{ qty: 1.5, unit_price_minor: 100 }, { qty: 1, unit_price_minor: 50 }])).toBe(200);
  });

  it('detects pending generation', () => {
    expect(isTemplateDue('2020-01-01', new Date('2026-06-01'))).toBe(true);
    expect(isTemplateDue('2099-12-31', new Date('2026-06-01'))).toBe(false);
    expect(templateRunKey('2026-03-05T12:00:00Z')).toBe('2026-03-05');
  });
});