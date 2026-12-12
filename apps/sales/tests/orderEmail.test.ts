import { describe, expect, it } from 'vitest';
import { orderEmailSummary } from '../src/utils/orderEmail';

describe('orderEmailSummary', () => {
  const order = { number: 'PV-26-0001', customer: 'Hotel Exemplo', currency: 'BRL', total_minor: 15000 };

  it('lists the items and the total, skipping cancelled lines', () => {
    const text = orderEmailSummary(order, [
      { line_no: 1, description: 'Luminária', qty: 2, uom: 'un', unit_price_minor: 5000, line_total_minor: 10000 },
      { line_no: 2, product_name: 'Pendente', qty: 1, uom: 'un', unit_price_minor: 5000, line_total_minor: 5000 },
      { line_no: 3, description: 'Cancelada', qty: 9, uom: 'un', unit_price_minor: 1, line_total_minor: 9, cancelled: true } as never,
    ]);
    expect(text).toContain('Pedido PV-26-0001 para Hotel Exemplo.');
    expect(text).toContain('1. Luminária: 2 un x');
    expect(text).toContain('2. Pendente: 1 un x');
    expect(text).not.toContain('Cancelada');
    expect(text).toMatch(/Total: R\$\s150,00/);
  });
});
