import { describe, expect, it } from 'vitest';
import { buildCarneHtml, buildInvoiceHtml, type DocCompany, type InvoiceDoc } from '../src/utils/invoiceDocument';

const company: DocCompany = {
  legal_name: 'Lumina Bronze Iluminação Ltda',
  trade_name: 'Lumina Bronze',
  tax_id_label: 'CNPJ',
  tax_id: '12.345.678/0001-90',
  address_line: 'Rua das Luminárias, 10',
  city: 'São Paulo',
  state: 'SP',
  zip: '01000-000',
  phone: '+55 11 90000-0000',
  email: 'financeiro@lumina.test',
  pix_key: 'financeiro@lumina.test',
  currency: 'BRL',
};

const invoice: InvoiceDoc = {
  number: 'NF-25-0001',
  currency: 'BRL',
  issued_at: '2026-01-10',
  total_minor: 100000,
  balance_minor: 40000,
  notes: 'Obrigado <script>alert(1)</script>',
  client_name: 'Hotel <Serra> Azul',
  client_tax_id: '12.345.678/0001-90',
  client_tax_id_type: 'cnpj',
  lines: [{ line_no: 1, product_code: 'PD-AUR-40', description: 'Pendente Aurora', qty: 2, uom: 'un', unit_price_minor: 50000, line_total_minor: 100000 }],
  installments: [
    { seq: 1, due_date: '2026-01-10', amount_minor: 60000, open_minor: 60000, status: 'overdue' },
    { seq: 2, due_date: '2026-02-10', amount_minor: 40000, open_minor: 40000, status: 'open' },
  ],
  boleto_linha_digitavel: '00190.00009 01234.567890 12345.678901 2 12340000010000',
};

describe('invoice document', () => {
  const html = buildInvoiceHtml(company, invoice);

  it('prints the issuer data from settings', () => {
    expect(html).toContain('Lumina Bronze');
    expect(html).toContain('12.345.678/0001-90');
    expect(html).toContain('Rua das Luminárias, 10');
    expect(html).toContain('São Paulo/SP');
  });

  it('shows the client, items and installments', () => {
    expect(html).toContain('Pendente Aurora');
    expect(html).toContain('R$');
    expect(html).toContain('Vencimento');
  });

  it('generates a Pix code for the open balance and prints the boleto', () => {
    expect(html).toContain('br.gov.bcb.pix');
    expect(html).toContain('5406400.00');
    expect(html).toContain('00190.00009');
  });

  it('escapes untrusted text', () => {
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('Hotel &lt;Serra&gt; Azul');
  });

  it('prints no Pix without the company key', () => {
    const noKey = buildInvoiceHtml({ ...company, pix_key: null }, invoice);
    expect(noKey).not.toContain('br.gov.bcb.pix');
  });
});

describe('carnê document', () => {
  it('prints one slip per installment with page breaks and each amount', () => {
    const html = buildCarneHtml(company, invoice, invoice.installments);
    expect(html.match(/class="slip"/g)).toHaveLength(2);
    expect(html).toContain('Parcela 1/2');
    expect(html).toContain('Parcela 2/2');
    expect(html).toContain('5406600.00');
    expect(html).toContain('page-break-after:always');
  });

  it('uses the still-open amount of a partly paid installment', () => {
    const html = buildCarneHtml(company, invoice, [{ ...invoice.installments[0], amount_minor: 60000, open_minor: 15000, status: 'open' }]);
    expect(html).toContain('5406150.00');
  });

  it('prints nothing due and no Pix on a settled installment', () => {
    const html = buildCarneHtml(company, invoice, [{ ...invoice.installments[0], open_minor: 0, status: 'paid' }]);
    expect(html).toContain('0,00');
    expect(html).not.toContain('br.gov.bcb.pix');
  });
});
