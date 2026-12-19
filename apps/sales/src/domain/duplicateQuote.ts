import dayjs from 'dayjs';

export type QuoteHeaderForDuplicate = {
  account_id: string;
  contact_id?: string | null;
  payment_term_id?: string | null;
  notes?: string | null;
  currency?: string | null;
};

export type QuoteLineForDuplicate = {
  line_no: number;
  product_id?: string;
  description?: string | null;
  qty: number | string;
  uom?: string | null;
  unit_price_minor?: number | null;
  discount_bp?: number | null;
  tax_minor?: number | null;
};

const defined = <T extends Record<string, unknown>>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null)) as {
    [K in keyof T as T[K] extends null | undefined ? never : K]: Exclude<T[K], null | undefined>;
  };

export function buildDuplicateQuotePayload(source: QuoteHeaderForDuplicate, newId: string, validityDays: number) {
  return defined({
    id: newId,
    account_id: source.account_id,
    contact_id: source.contact_id,
    payment_term_id: source.payment_term_id,
    notes: source.notes,
    currency: source.currency,
    valid_until: dayjs().add(validityDays, 'day').format('YYYY-MM-DD'),
  });
}

export function buildDuplicateQuoteLinePayload(line: QuoteLineForDuplicate, quoteId: string, lineId: string) {
  return defined({
    id: lineId,
    quote_id: quoteId,
    line_no: line.line_no,
    product_id: line.product_id,
    description: line.description,
    qty: Number(line.qty),
    uom: line.uom,
    unit_price_minor: line.unit_price_minor,
    discount_bp: line.discount_bp,
    tax_minor: line.tax_minor,
  });
}