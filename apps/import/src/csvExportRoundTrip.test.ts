import { describe, expect, it } from 'vitest';
import { csvText as inventoryCsv } from '../../inventory/src/utils/exportCsv';
import { csvText as salesCsv } from '../../sales/src/utils/exportCsv';
import { buildPlan, parseCsv } from './dolibarr';

const emptyRefs = {
  salesAccount: {},
  salesContact: {},
  salesProduct: {},
  billingClient: {},
  billingInvoice: {},
  billingPayment: {},
};

describe('app CSV export → import parse/map', () => {
  it('imports inventory stock export as products (generic) without row errors', () => {
    const headers = ['SKU', 'Nome', 'Tipo', 'Unidade', 'Em estoque', 'Reservado', 'Disponível', 'Mínimo', 'A receber', 'Situação'];
    const row = ['SKU-01', 'Parafuso M6', 'Matéria-prima', 'un', 10, 2, 8, 5, 0, 'Normal'];
    const table = parseCsv(inventoryCsv(headers, [row]));
    expect(table.rows).toHaveLength(1);
    const plan = buildPlan({ preset: 'generic', tables: { products: table }, refs: emptyRefs });
    expect(plan.stats.products.errors).toBe(0);
    expect(plan.rows.filter((r) => r.entity === 'products' && r.classification === 'error')).toHaveLength(0);
  });

  it('imports sales companies export (dolibarr preset) without row errors', () => {
    const headers = ['Razão social', 'Nome fantasia', 'Segmento', 'Situação', 'Responsável', 'Contatos', 'Pipeline aberto'];
    const row = ['Acme Ltda', 'Acme', 'Indústria', 'Ativo', 'Ana', 2, '1.234,56'];
    const table = parseCsv(salesCsv(headers, [row]));
    expect(table.rows).toHaveLength(1);
    const plan = buildPlan({ preset: 'dolibarr', tables: { customers: table }, refs: emptyRefs });
    expect(plan.stats.customers.errors).toBe(0);
    expect(plan.rows.filter((r) => r.entity === 'customers' && r.classification === 'error')).toHaveLength(0);
  });
});