import { describe as suite, expect, it } from 'vitest';
import { defaultSelection, describe, getOverview, summarize, worstFirst } from '../src/data';

const { subsystems, summary } = getOverview();

suite('demo overview', () => {
  it('matches the spec golden numbers', () => {
    expect(subsystems.map((s) => s.score)).toEqual([90, 40, 80, 100, 60, 100, 100, 100, null]);
    expect(summary).toMatchObject({ index: 84, band: 'warning', known: 8, total: 9, partial: false, alerts: 9, critical: 2 });
  });

  it('keeps the ring order', () => {
    expect(subsystems.map((s) => s.slug)).toEqual([
      'marketing', 'sales', 'billing', 'purchasing', 'inventory', 'production', 'shipping', 'hr', 'legal',
    ]);
  });

  it('selects the worst critical area and sorts worst first', () => {
    expect(defaultSelection(subsystems)).toBe('sales');
    expect(worstFirst(subsystems).slice(0, 5).map((s) => s.slug)).toEqual(['sales', 'inventory', 'billing', 'marketing', 'legal']);
  });

  it('never reads an unknown source as zero or healthy', () => {
    const unknown = subsystems.map((s) => ({ ...s, score: null, status: 'unknown' as const }));
    expect(summarize(unknown)).toMatchObject({ index: null, band: 'unknown', partial: true });
    expect(describe(subsystems[8])).toBe('Jurídico, desconhecido, não conectado');
  });
});
