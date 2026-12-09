import { describe as suite, expect, it } from 'vitest';
import { alertRows, defaultSelection, describe, summarize, toOverview, updatedText, worstFirst, type HealthRow, type Slug } from '../src/data';

const now = Date.parse('2026-12-03T12:00:00Z');
const row = (slug: Slug, active: number, overdue = 0, due_soon = 0): HealthRow =>
  ({ slug, visible: true, active, overdue, due_soon, updated_at: '2026-12-03T11:30:00Z' });
const { subsystems, summary } = toOverview([
  row('marketing', 6, 0, 2), row('sales', 14, 3, 2), row('billing', 21, 0, 4), row('purchasing', 5), row('inventory', 3, 1, 0),
  row('production', 9), row('shipping', 7), { ...row('hr', 0), updated_at: null },
  { slug: 'legal', visible: false, active: null, overdue: null, due_soon: null, updated_at: null },
], now);

suite('live overview', () => {
  it('scores overdue as critical and due soon as warning', () => {
    expect(subsystems.map((s) => s.score)).toEqual([90, 60, 90, 100, 70, 100, 100, 100, null]);
    expect(summary).toMatchObject({ index: 89, band: 'warning', known: 8, total: 9, partial: false, alerts: 5, critical: 2 });
  });

  it('keeps the ring order', () => {
    expect(subsystems.map((s) => s.slug)).toEqual([
      'marketing', 'sales', 'billing', 'purchasing', 'inventory', 'production', 'shipping', 'hr', 'legal',
    ]);
  });

  it('selects the worst critical area and sorts worst first', () => {
    expect(defaultSelection(subsystems)).toBe('sales');
    expect(worstFirst(subsystems).slice(0, 5).map((s) => s.slug)).toEqual(['sales', 'inventory', 'marketing', 'billing', 'legal']);
  });

  it('never opens on a locked area when another is readable', () => {
    const one = toOverview([{ slug: 'legal', visible: true, active: 1, overdue: 0, due_soon: 0, updated_at: null }], now);
    expect(defaultSelection(one.subsystems)).toBe('legal');
  });

  it('never reads a locked or missing area as zero or healthy', () => {
    expect(describe(subsystems[8]!)).toBe('Jurídico, sem acesso');
    const none = toOverview([], now);
    expect(none.summary).toMatchObject({ index: null, band: 'unknown', partial: true });
    expect(describe(none.subsystems[8]!)).toBe('Jurídico, sem resposta');
    expect(summarize(none.subsystems).known).toBe(0);
  });

  it('says when data last changed, or that nothing is open', () => {
    expect(updatedText(subsystems[0]!)).toBe('Última mudança há 30 min');
    expect(updatedText(subsystems[7]!)).toBe('Nada em aberto');
  });
});

suite('alerts', () => {
  it('lists one alert per firing rule, worst area first, skipping locked areas', () => {
    const rows = alertRows(subsystems);
    expect(rows.map((r) => `${r.area}:${r.status}`)).toEqual(['Vendas e atendimento:critical', 'Vendas e atendimento:warning', 'Estoque:critical', 'Marketing:warning', 'Faturamento:warning']);
    expect(rows[0]!.text).toBe('3 em atraso');
    expect(rows[1]!.text).toBe('2 vencem em até 3 dias');
    expect(rows[2]!.text).toBe('1 com falta ou ruptura');
    expect(rows.some((r) => r.area === 'Jurídico')).toBe(false);
  });
});

suite('stored rules', () => {
  const sales = (rule: { warn: number | null; crit: number | null; enabled: boolean }) =>
    toOverview([row('sales', 14, 3, 2)], now, [{ subsystem: 'sales', ...rule }]).subsystems.find((s) => s.slug === 'sales')!;

  it('defaults to one item without a stored rule', () => {
    expect(sales({ warn: null, crit: null, enabled: true })).toMatchObject({ status: 'critical', fires: { crit: true, warn: true } });
  });

  it('needs as many items as the limit says', () => {
    expect(sales({ warn: 3, crit: 4, enabled: true })).toMatchObject({ status: 'healthy', score: 100, fires: { crit: false, warn: false } });
    expect(sales({ warn: 2, crit: 4, enabled: true })).toMatchObject({ status: 'warning', fires: { crit: false, warn: true } });
    expect(sales({ warn: 5, crit: 3, enabled: true })).toMatchObject({ status: 'critical', fires: { crit: true, warn: false } });
  });

  it('stays quiet when the rule is off and drops its alerts', () => {
    const off = toOverview([row('sales', 14, 3, 2)], now, [{ subsystem: 'sales', warn: 1, crit: 1, enabled: false }]);
    expect(off.subsystems.find((s) => s.slug === 'sales')).toMatchObject({ status: 'healthy', alerts: 0 });
    expect(alertRows(off.subsystems)).toEqual([]);
  });
});
