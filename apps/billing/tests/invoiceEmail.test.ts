import { describe, expect, it } from 'vitest';
import { invoiceEmailSendFailure, invoiceEmailSummary } from '../src/utils/invoiceEmail';

describe('invoiceEmailSendFailure', () => {
  it('maps unconfigured sender and rate limits without logging', () => {
    expect(invoiceEmailSendFailure({ status: 503 }).logFailure).toBe(false);
    expect(invoiceEmailSendFailure({ status: 503 }).message).toContain('remetente');
    expect(invoiceEmailSendFailure({ code: 'email_from_unconfigured' }).logFailure).toBe(false);
    expect(invoiceEmailSendFailure({ message: 'email from address is not configured' }).logFailure).toBe(false);
    expect(invoiceEmailSendFailure({ status: 429 }).message).toContain('minuto');
    expect(invoiceEmailSendFailure({ status: 429 }).logFailure).toBe(false);
    expect(invoiceEmailSendFailure({ code: 'ALREADY_REMINDED', message: 'x' }).logFailure).toBe(false);
    expect(invoiceEmailSendFailure(new Error('smtp down')).logFailure).toBe(true);
  });
});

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
