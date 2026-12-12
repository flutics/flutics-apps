import { describe, expect, it } from 'vitest';
import { buildDunningMessage, whatsappHref } from '../src/utils/dunning';

const items = [
  { invoice_number: 'NF-25-0001', seq: 1, due_date: '2026-01-10', amount_minor: 60000, currency: 'BRL', days_past: 12 },
  { invoice_number: 'NF-25-0002', seq: 2, due_date: '2026-02-10', amount_minor: 40000, currency: 'BRL', days_past: 1 },
];

describe('buildDunningMessage', () => {
  const text = buildDunningMessage('Hotel Serra Azul', items, 'Lumina Bronze');

  it('lists every installment with total and days late', () => {
    expect(text).toContain('Hotel Serra Azul');
    expect(text).toContain('2 parcela(s)');
    expect(text).toContain('1.000,00');
    expect(text).toContain('NF-25-0001, parcela 1');
    expect(text).toContain('(12 dias)');
    expect(text).toContain('(1 dia)');
    expect(text).toContain('Lumina Bronze');
  });
});

describe('whatsappHref', () => {
  it('adds the Brazil country code to a local number', () => {
    expect(whatsappHref('(11) 98888-2100', 'Oi')).toBe(`https://wa.me/5511988882100?text=${encodeURIComponent('Oi')}`);
  });

  it('keeps an international number and encodes the text', () => {
    expect(whatsappHref('+55 45 98888-2100', 'Olá & tudo bem?')).toContain('https://wa.me/5545988882100?text=Ol%C3%A1%20%26%20tudo%20bem%3F');
  });

  it('returns null without a phone', () => {
    expect(whatsappHref(null, 'x')).toBeNull();
    expect(whatsappHref('---', 'x')).toBeNull();
  });
});
