import { describe, expect, it } from 'vitest';
import { buildCreditNoteHtml, type CreditNoteDoc, type DocCompany } from '../src/utils/invoiceDocument';

const company: DocCompany = {
  legal_name: 'Lumina Bronze Iluminação Ltda',
  trade_name: 'Lumina Bronze',
  tax_id_label: 'CNPJ',
  tax_id: '12.345.678/0001-90',
  address_line: 'Rua das Luminárias, 10',
  city: 'São Paulo',
  state: 'SP',
  currency: 'BRL',
};

const base: CreditNoteDoc = {
  number: 'NC-26-0001',
  status: 'issued',
  currency: 'BRL',
  issued_on: '2026-02-01',
  reason: 'Devolução parcial',
  amount_minor: 15000,
  invoice_number: 'NF-25-0003',
  invoice_issued_at: '2026-01-15',
  invoice_total_minor: 100000,
  invoice_settled_minor: 40000,
  sales_order_number: 'PV-26-0142',
  client_name: 'Hotel Azul',
  client_tax_id: '12.345.678/0001-91',
  client_tax_id_type: 'cnpj',
};

describe('credit note document', () => {
  const html = buildCreditNoteHtml(company, base);

  it('prints the issuer data from settings', () => {
    expect(html).toContain('Lumina Bronze');
    expect(html).toContain('12.345.678/0001-90');
    expect(html).toContain('São Paulo/SP');
  });

  it('shows client, invoice reference and credited amount with R$', () => {
    expect(html).toContain('Hotel Azul');
    expect(html).toContain('NF-25-0003');
    expect(html).toContain('PV-26-0142');
    expect(html).toContain('Devolução parcial');
    expect(html).toContain('R$');
    expect(html).toContain('Total da fatura');
    expect(html).toContain('Crédito desta nota');
  });

  it('escapes untrusted text in reason and client name', () => {
    const unsafe = buildCreditNoteHtml(company, {
      ...base,
      reason: 'Erro <script>x</script>',
      client_name: 'Cliente <evil>',
    });
    expect(unsafe).not.toContain('<script>x</script>');
    expect(unsafe).toContain('&lt;script&gt;x&lt;/script&gt;');
    expect(unsafe).toContain('Cliente &lt;evil&gt;');
  });

  it('shows Anulada when void', () => {
    const voided = buildCreditNoteHtml(company, { ...base, status: 'void' });
    expect(voided).toContain('Anulada');
  });

  it('omits sales order line when absent', () => {
    const noSo = buildCreditNoteHtml(company, { ...base, sales_order_number: null });
    expect(noSo).not.toContain('Pedido');
  });

  it('includes print layout hints', () => {
    expect(html).toContain('@page');
    expect(html).toContain('break-inside');
  });
});