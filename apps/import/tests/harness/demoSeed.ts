import type { EntityId } from '../../src/dolibarr';

const raw = import.meta.glob<string>('../../src/fixtures/dolibarr/pt-*.csv', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const FILE: Record<EntityId, string> = {
  customers: 'pt-customers.csv',
  contacts: 'pt-contacts.csv',
  products: 'pt-products.csv',
  locations: 'pt-locations.csv',
  stockBalances: 'pt-stock-balances.csv',
  suppliers: 'pt-suppliers.csv',
  quotes: 'pt-quotes.csv',
  orders: 'pt-orders.csv',
  invoices: 'pt-invoices.csv',
  payments: 'pt-payments.csv',
  creditNotes: 'pt-credit-notes.csv',
  supplierBills: 'pt-supplier-bills.csv',
};

function load(name: string, suffix: string): string {
  const key = `../../src/fixtures/dolibarr/${name}`;
  const text = raw[key];
  if (!text) return '';
  const numeric = suffix.replace(/\D/g, '') || '42';
  return text.replace(/\{S\}/g, suffix).replace(/\{N\}/g, numeric);
}

/** Lumina-style demo CSV for harness screenshots (company labels only). */
export function demoCsvBundle(suffix = 'demo'): Record<EntityId, string> {
  const out = {} as Record<EntityId, string>;
  for (const e of Object.keys(FILE) as EntityId[]) {
    out[e] = load(FILE[e], suffix);
  }
  return out;
}