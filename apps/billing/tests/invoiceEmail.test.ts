import { describe, expect, it } from 'vitest';
import { invoiceEmailSummary } from '../src/utils/invoiceEmail';

describe('invoiceEmailSummary', () => {
  it('lists the items, the total and the open balance', () => {
    const text = invoiceEmailSummary({ number: 'NF-26-0001', client_name: 'Cliente Exemplo', currency: 'BRL', total_minor: 10000, balance_minor: 4000 }, [
      { line_no: 1, description: 'Serviço', product_code: null, qty: 2, unit_price_minor: 5000, line_total_minor: 10000 },
    ]);
    expect(text).toContain('Fatura NF-26-0001 para Cliente Exemplo.');
    expect(text).toContain('1. Serviço: 2 x');
    expect(text).toMatch(/Total: R\$\s100,00/);
    expect(text).toMatch(/Em aberto: R\$\s40,00/);
  });
});
