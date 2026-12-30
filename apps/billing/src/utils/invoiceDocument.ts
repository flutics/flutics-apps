import { t } from '../i18n';
import { files, toast } from '@flutics/sdk';
import { formatMinor } from './formatMoney';
import { currentLocale } from '../flutics-ui';
import { formatDatePt } from './labels';
import { buildPixPayload } from './pix';

export type DocCompany = {
  legal_name?: string | null;
  trade_name?: string | null;
  tax_id_label?: string | null;
  tax_id?: string | null;
  address_line?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  phone?: string | null;
  email?: string | null;
  pix_key?: string | null;
  currency?: string;
};

export type DocLine = { line_no: number; product_code?: string | null; description?: string | null; qty: number; uom?: string | null; unit_price_minor: number; line_total_minor: number };

export type DocInstallment = { seq: number; due_date: string; amount_minor: number; open_minor?: number | null; status: string };

export type InvoiceDoc = {
  number: string;
  currency: string;
  issued_at?: string | null;
  subtotal_minor?: number | null;
  tax_minor?: number | null;
  discount_minor?: number | null;
  total_minor: number;
  /** What is still to pay; printed as the Pix amount. */
  balance_minor?: number | null;
  notes?: string | null;
  client_name: string;
  client_tax_id?: string | null;
  client_tax_id_type?: string | null;
  client_email?: string | null;
  client_phone?: string | null;
  lines: DocLine[];
  installments: DocInstallment[];
  boleto_linha_digitavel?: string | null;
  pix_copy_paste?: string | null;
};

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const line = (v: string | null | undefined) => (v && String(v).trim() ? esc(v) : '');

export type CreditNoteDoc = {
  number: string;
  status: 'issued' | 'void';
  currency: string;
  issued_on: string | null;
  reason: string;
  amount_minor: number;
  invoice_number: string;
  invoice_issued_at?: string | null;
  invoice_total_minor: number;
  invoice_settled_minor: number;
  sales_order_number?: string | null;
  client_name: string;
  client_tax_id?: string | null;
  client_tax_id_type?: string | null;
  client_email?: string | null;
  client_phone?: string | null;
};

type DocClient = Pick<CreditNoteDoc, 'client_name' | 'client_tax_id' | 'client_tax_id_type' | 'client_email' | 'client_phone'>;

const STYLE = `@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font:13px/1.45 system-ui,-apple-system,sans-serif;color:#1b1f24;margin:0}
h1{font-size:20px;margin:0}h2{font-size:15px;margin:0 0 6px;margin-top:18px}.muted{color:#5b6570}.right{text-align:right}.nowrap{white-space:nowrap}
.header{display:flex;justify-content:space-between;gap:24px;border-bottom:2px solid #d9dee3;padding-bottom:14px}
.company{max-width:62%}.issuer{font-size:16px;font-weight:650}.doc-title{text-align:right}.doc-title .number{font-size:22px;font-weight:650}
.meta{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:16px 0}.block{border:1px solid #d9dee3;border-radius:6px;padding:10px 12px}
.row{display:flex;justify-content:space-between;gap:16px}tr{break-inside:avoid}
table{width:100%;border-collapse:collapse;margin-top:6px}th,td{padding:7px 6px;border-bottom:1px solid #dde2e7;text-align:left;vertical-align:top}
th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#5b6570}.total{margin-top:12px;display:flex;justify-content:flex-end;gap:18px;font-size:16px;font-weight:650}
.summary{margin-top:14px;max-width:360px;margin-left:auto}.summary .row{padding:4px 0}
@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.pix{margin-top:14px;border:1px dashed #9aa3ad;border-radius:6px;padding:10px 12px;page-break-inside:avoid}
.pix code{display:block;word-break:break-all;font-size:11px;margin-top:4px;line-height:1.35}
.notes{margin-top:14px;white-space:pre-wrap}.footer{margin-top:20px;font-size:11px;color:#5b6570}
.slip{page-break-after:always;border:1px solid #333;border-radius:8px;padding:14px 16px;margin-bottom:14px}
.slip:last-child{page-break-after:auto}.slip .amount{font-size:22px;font-weight:700}.slip .row{display:flex;justify-content:space-between;gap:16px}`;

function issuerHtml(company: DocCompany): string {
  const name = line(company.trade_name) || line(company.legal_name) || t('Company');
  const legal = line(company.trade_name) && line(company.legal_name) ? `<div>${esc(company.legal_name)}</div>` : '';
  const doc = [line(company.tax_id_label), line(company.tax_id)].filter(Boolean).join(' ');
  const place = [line(company.address_line), [line(company.city), line(company.state)].filter(Boolean).join('/'), line(company.zip)].filter(Boolean).join(' · ');
  const contact = [line(company.phone), line(company.email)].filter(Boolean).join(' · ');
  return `<div class="company"><div class="issuer">${name}</div>${legal}${doc ? `<div>${doc}</div>` : ''}${place ? `<div class="muted">${place}</div>` : ''}${contact ? `<div class="muted">${contact}</div>` : ''}</div>`;
}

function clientHtml(client: DocClient): string {
  const doc = [line(client.client_tax_id_type)?.toUpperCase(), line(client.client_tax_id)].filter(Boolean).join(' ');
  const contact = [line(client.client_email), line(client.client_phone)].filter(Boolean).join(' · ');
  return `<div class="block"><div class="muted">${t('Customer')}</div><strong>${esc(client.client_name)}</strong>${doc ? `<div>${doc}</div>` : ''}${contact ? `<div class="muted">${contact}</div>` : ''}</div>`;
}

function creditReferenceHtml(n: CreditNoteDoc): string {
  const order = n.sales_order_number?.trim() ? `<div>${t('Order')} ${esc(n.sales_order_number)}</div>` : '';
  return `<div class="block"><div class="muted">${t('Reference')}</div><div>${t('Original invoice')} <strong>${esc(n.invoice_number)}</strong></div><div class="muted">${t('Issued on')} ${date(n.invoice_issued_at)}</div>${order}</div>`;
}

/** Printable credit note: issuer, client, invoice reference, reason and credited amount. */
export function buildCreditNoteHtml(company: DocCompany, n: CreditNoteDoc): string {
  const voidLabel = n.status === 'void' ? `<div><strong>${t('Voided')}</strong></div>` : '';
  return `<!doctype html><html lang="${currentLocale()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t('Credit note')} ${esc(n.number)}</title><style>${STYLE}</style></head><body>
<div class="header">${issuerHtml(company)}<div class="doc-title"><div class="muted">${t('Credit note')}</div><div class="number">${esc(n.number)}</div><div class="muted">${t('Issued on')} ${date(n.issued_on)}</div>${voidLabel}</div></div>
<div class="meta">${clientHtml(n)}${creditReferenceHtml(n)}</div>
<h2>${t('Reason')}</h2>
<table><thead><tr><th>${t('Description')}</th><th class="right">${t('Credited amount')}</th></tr></thead><tbody><tr><td>${esc(n.reason)}</td><td class="right nowrap">${money(n.amount_minor, n.currency)}</td></tr></tbody></table>
<div class="summary block"><div class="row"><span>${t('Invoice total')}</span><strong>${money(n.invoice_total_minor, n.currency)}</strong></div><div class="row"><span>${t('Credit from this note')}</span><strong>${money(n.amount_minor, n.currency)}</strong></div></div>
<div class="footer">${t('Document generated by Flutics Billing.')}</div>
</body></html>`;
}

function pixBlock(code: string | null, label = t('Pix copy and paste')): string {
  return code ? `<div class="pix"><strong>${esc(label)}</strong><code>${esc(code)}</code></div>` : '';
}

function boletoBlock(inv: InvoiceDoc): string {
  return inv.boleto_linha_digitavel
    ? `<div class="pix"><strong>${t('Boleto payment line')}</strong><code>${esc(inv.boleto_linha_digitavel)}</code></div>`
    : '';
}

const money = (minor: number | null | undefined, currency: string) => esc(formatMinor(minor ?? 0, currency));
const date = (iso: string | null | undefined) => esc(formatDatePt(iso));

function pixFor(company: DocCompany, inv: InvoiceDoc, amountMinor: number | null | undefined): string | null {
  if (!company.pix_key || inv.currency !== 'BRL' || !amountMinor || amountMinor <= 0) return null;
  return (
    buildPixPayload({
      key: company.pix_key,
      merchantName: company.trade_name || company.legal_name,
      merchantCity: company.city,
      amountMinor,
    }) ?? null
  );
}

/** Full invoice: issuer, client, items, installments and the payment codes. */
export function buildInvoiceHtml(company: DocCompany, inv: InvoiceDoc): string {
  const total = Number(inv.total_minor ?? 0);
  const due = Number(inv.balance_minor ?? total);
  const pixCode = due > 0 ? (pixFor(company, inv, due) ?? inv.pix_copy_paste ?? null) : null;
  const rows = inv.lines
    .map(
      (l) =>
        `<tr><td>${esc(l.line_no)}</td><td>${esc([l.product_code, l.description].filter(Boolean).join(' · ') || '—')}</td><td class="right nowrap">${esc(l.qty)} ${esc(l.uom ?? 'un')}</td><td class="right nowrap">${money(l.unit_price_minor, inv.currency)}</td><td class="right nowrap">${money(l.line_total_minor, inv.currency)}</td></tr>`,
    )
    .join('');
  const installments = inv.installments
    .map(
      (i) =>
        `<tr><td>${esc(i.seq)}</td><td>${date(i.due_date)}</td><td class="right nowrap">${money(i.amount_minor, inv.currency)}</td><td>${esc(i.status)}</td></tr>`,
    )
    .join('');
  const extras = [
    inv.tax_minor ? `<div>${t('Taxes')} ${money(inv.tax_minor, inv.currency)}</div>` : '',
    inv.discount_minor ? `<div>${t('Discount')} ${money(inv.discount_minor, inv.currency)}</div>` : '',
  ].join('');
  return `<!doctype html><html lang="${currentLocale()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t('Invoice')} ${esc(inv.number)}</title><style>${STYLE}</style></head><body>
<div class="header">${issuerHtml(company)}<div class="doc-title"><div class="muted">${t('Invoice')}</div><div class="number">${esc(inv.number)}</div><div class="muted">${t('Issued on')} ${date(inv.issued_at)}</div></div></div>
<div class="meta">${clientHtml(inv)}<div class="block"><div class="muted">${t('Summary')}</div><div class="row"><span>Total</span><strong>${money(total, inv.currency)}</strong></div><div class="row"><span>${t('Open')}</span><strong>${money(inv.balance_minor ?? total, inv.currency)}</strong></div></div></div>
${rows ? `<h2>${t('Items')}</h2><table><thead><tr><th>#</th><th>${t('Item')}</th><th class="right">${t('Qty')}</th><th class="right">${t('Unit')}</th><th class="right">Total</th></tr></thead><tbody>${rows}</tbody></table>` : ''}
${installments ? `<h2 style="margin-top:18px">${t('Installments')}</h2><table><thead><tr><th>#</th><th>${t('Due date')}</th><th class="right">${t('Amount')}</th><th>${t('Status')}</th></tr></thead><tbody>${installments}</tbody></table>` : ''}
<div class="total"><span>Total</span><span>${money(total, inv.currency)}</span></div>${extras}
${pixBlock(pixCode)}
${boletoBlock(inv)}
${inv.notes ? `<div class="notes">${esc(inv.notes)}</div>` : ''}
<div class="footer">${t('Document generated by Flutics Billing.')}</div>
</body></html>`;
}

/** Carnê: one printable slip per installment, each with its own amount and Pix code. */
export function buildCarneHtml(company: DocCompany, inv: InvoiceDoc, installments: DocInstallment[]): string {
  const count = installments.length;
  const total = inv.installments.length || count;
  const slips = installments
    .map((inst, idx) => {
      const amount = inst.open_minor ?? inst.amount_minor;
      const pixCode = amount > 0 ? (pixFor(company, inv, amount) ?? inv.pix_copy_paste ?? null) : null;
      return `<section class="slip">
<div class="header">${issuerHtml(company)}<div class="doc-title"><div class="muted">${t('Payment book')}</div><div class="number">${t('Installment {{seq}}/{{total}}', { seq: esc(inst.seq), total: esc(total) })}</div><div class="muted">${t('Invoice')} ${esc(inv.number)}</div></div></div>
<div class="meta"><div class="block"><div class="muted">${t('Customer')}</div><strong>${esc(inv.client_name)}</strong>${inv.client_tax_id ? `<div>${esc(inv.client_tax_id)}</div>` : ''}</div><div class="block"><div class="muted">${t('Due date')}</div><div class="amount">${money(amount, inv.currency)}</div><div>${date(inst.due_date)}</div></div></div>
${pixBlock(pixCode, t('Pix copy and paste — installment {{seq}}', { seq: inst.seq }))}
${boletoBlock(inv)}
<div class="footer">${t('Pay by the due date. Document {{n}} of {{total}}.', { n: idx + 1, total: count })}</div>
</section>`;
    })
    .join('');
  return `<!doctype html><html lang="${currentLocale()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t('Payment book')} ${esc(inv.number)}</title><style>${STYLE}</style></head><body>${slips}</body></html>`;
}

const safeName = (text: string) => text.replace(/[^\w.-]/g, '-');

async function save(build: () => string, filename: string, message: string) {
  try {
    await files.save(build(), { filename, contentType: 'text/html' });
    toast(message);
  } catch {
    toast(t('Unable to generate document'), 'error');
  }
}

export function saveInvoiceHtml(company: DocCompany, inv: InvoiceDoc) {
  return save(() => buildInvoiceHtml(company, inv), `fatura-${safeName(inv.number)}.html`, t('Invoice saved. Open the file and print or save as a PDF.'));
}

export function saveCarneHtml(company: DocCompany, inv: InvoiceDoc, installments: DocInstallment[]) {
  return save(() => buildCarneHtml(company, inv, installments), `carne-${safeName(inv.number)}.html`, t('Carnet saved. Open the file and print or save as a PDF.'));
}

export function saveInstallmentHtml(company: DocCompany, inv: InvoiceDoc, installment: DocInstallment) {
  return save(
    () => buildCarneHtml(company, inv, [installment]),
    `fatura-${safeName(inv.number)}-parcela-${safeName(String(installment.seq))}.html`,
    t('Installment saved. Open the file and print or save as a PDF.'),
  );
}
