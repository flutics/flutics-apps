import { describe, expect, it, vi } from 'vitest';

vi.mock('@flutics/sdk', () => ({
  getLocale: () => 'pt-BR',
  useLocale: () => 'pt-BR', files: { save: vi.fn() }, toast: vi.fn() }));

import { buildQuoteHtml } from '../src/utils/quoteDocument';

const header = { number: 'OR-0001', account_name: 'Loja <Aurora> & Filhos', contact_name: null, valid_until: '2026-12-31', currency: 'BRL', total_minor: 150000, notes: 'Entrega em 10 dias' };

describe('buildQuoteHtml', () => {
  it('keeps the validity day of a bare date', () => {
    expect(buildQuoteHtml({ ...header, valid_until: '2026-12-10' }, [])).toContain('10/12/2026');
  });

  it('escapes customer-controlled text', () => {
    const html = buildQuoteHtml({ ...header, notes: '<script>x()</script>' }, []);
    expect(html).not.toContain('<script>');
    expect(html).toContain('Loja &lt;Aurora&gt; &amp; Filhos');
    expect(html).toContain('<h1>Orçamento OR-0001</h1>');
  });

  it('prints one row per line with discount and total', () => {
    const html = buildQuoteHtml(header, [{ line_no: 1, product_code: 'LUM-01', product_name: 'Luminária', qty: 2, uom: 'un', unit_price_minor: 80000, discount_bp: 500, line_total_minor: 152000 }]);
    expect(html).toContain('LUM-01 · Luminária');
    expect(html).toContain('5%');
    expect(html).toMatch(/Total R\$\s1\.500,00/);
  });
});
