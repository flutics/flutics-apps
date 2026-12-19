export type InvoiceLineForDuplicate = {
  description: string | null;
  product_code: string | null;
  qty: number;
  unit_price_minor: number;
};

export type InvoiceFormItem = {
  description?: string;
  product_code?: string;
  qty?: number;
  unit_price_minor?: number;
};

/** Maps invoice lines into Nova fatura form items (client + parcelas stay with form defaults). */
export function invoiceLinesToFormItems(lines: InvoiceLineForDuplicate[]): InvoiceFormItem[] {
  return lines.map((l) => ({
    description: l.description ?? undefined,
    product_code: l.product_code ?? undefined,
    qty: Number(l.qty),
    unit_price_minor: Number(l.unit_price_minor),
  }));
}