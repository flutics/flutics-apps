#!/usr/bin/env node
/**
 * Post-import verification: export counts vs Flutics external_ref maps + sampled fields.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeExternalRef, parseCsv, buildPlan, fetchAllRefs, importLocationCode } from '../../src/dolibarr.ts';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const exportDir = path.resolve(__dir, process.env.EXPORT_DIR ?? 'generated-export');
const CLI = process.env.FLUTICS_CLI ?? 'flutics';
const WS = process.env.FLUTICS_WORKSPACE ?? 'acme-ops';

function run(args) {
  return execFileSync(CLI, args, {
    encoding: 'utf8',
    env: { ...process.env, FLUTICS_WORKSPACE: WS },
  });
}

function qry(app, id, args = {}) {
  return JSON.parse(run(['query', app, id, '--args', JSON.stringify(args)])).rows ?? [];
}

async function pageAll(queryId, { app = 'import' } = {}) {
  const rows = [];
  for (let offset = 0; ; offset += 500) {
    const batch = qry(app, queryId, { limit: 500, offset });
    rows.push(...batch);
    if (batch.length < 500) break;
  }
  return rows;
}

function loadTable(name) {
  const p = path.join(exportDir, `${name}.csv`);
  if (!fs.existsSync(p)) return null;
  return parseCsv(fs.readFileSync(p, 'utf8'));
}

function parseMoneyBr(s) {
  const t = String(s ?? '').trim().replace(/\./g, '').replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function eurosToMinor(e) {
  return Math.round(e * 100);
}

const tables = {
  customers: loadTable('customers'),
  contacts: loadTable('contacts'),
  products: loadTable('products'),
  locations: loadTable('locations'),
  stockBalances: loadTable('stockBalances'),
  suppliers: loadTable('suppliers'),
  quotes: loadTable('quotes'),
  orders: loadTable('orders'),
  invoices: loadTable('invoices'),
  payments: loadTable('payments'),
  creditNotes: loadTable('creditNotes'),
  supplierBills: loadTable('supplierBills'),
};

const counts = JSON.parse(fs.readFileSync(path.join(exportDir, 'counts.json'), 'utf8'));
const manifest = fs.existsSync(path.join(__dir, 'seed-manifest.json'))
  ? JSON.parse(fs.readFileSync(path.join(__dir, 'seed-manifest.json'), 'utf8'))
  : {};

const io = {
  action: async (id, args) => {
    const j = JSON.parse(run(['action', 'import', id, '--args', JSON.stringify(args)]));
    return j.row_count ?? j.rows?.[0]?.row_count;
  },
  query: async (id, args) => {
    const rows = qry('import', id, args);
    return { rows, truncated: rows.length >= 500 };
  },
};

const refs = await fetchAllRefs(io);
const plan = buildPlan({
  preset: 'dolibarr',
  tables: Object.fromEntries(Object.entries(tables).filter(([, v]) => v?.rows?.length)),
  refs,
});
const expectedNew = Object.fromEntries(
  Object.entries(plan.stats).map(([k, s]) => [k, s.new + s.existing]),
);

const salesAccounts = new Set(
  (await pageAll('sales_refs_page')).filter((r) => r.kind === 'account').map((r) => r.external_ref),
);
const salesContacts = new Set(
  (await pageAll('sales_refs_page')).filter((r) => r.kind === 'contact').map((r) => r.external_ref),
);
const salesProducts = new Set(
  (await pageAll('sales_refs_page')).filter((r) => r.kind === 'product').map((r) => r.external_ref),
);
const salesDocs = await pageAll('sales_document_refs_page');
const quotesRef = new Set(salesDocs.filter((r) => r.kind === 'quote').map((r) => r.external_ref));
const ordersRef = new Set(salesDocs.filter((r) => r.kind === 'order').map((r) => r.external_ref));
const stockRefs = new Set((await pageAll('stock_balance_refs_page')).map((r) => r.external_ref));
const billing = await pageAll('billing_refs_page');
const clientsRef = new Set(billing.filter((r) => r.entity === 'client').map((r) => r.external_ref));
const invoicesRef = new Set(billing.filter((r) => r.entity === 'invoice').map((r) => r.external_ref));
const paymentsRef = new Set(billing.filter((r) => r.entity === 'payment').map((r) => r.external_ref));
const creditNotesRef = new Set(billing.filter((r) => r.entity === 'credit_note').map((r) => r.external_ref));
const locationsByCode = new Map((await pageAll('location_refs_page')).map((r) => [r.code, r.id]));
const locationsRef = new Set(
  [...locationsByCode.keys()].map((code) => makeExternalRef('locations', importLocationCode(code))),
);
const suppliersRef = new Set((await pageAll('supplier_refs_page')).map((r) => r.external_ref));
const billsRef = new Set((await pageAll('bill_refs_page')).map((r) => r.external_ref));

function countImported(entity, set) {
  const postPlan = buildPlan({
    preset: 'dolibarr',
    tables: Object.fromEntries(Object.entries(tables).filter(([, v]) => v?.rows?.length)),
    refs,
  });
  const expected = postPlan.rows.filter((r) => r.entity === entity && r.classification !== 'error');
  const unique = new Map();
  for (const r of expected) unique.set(r.externalRef, r);
  let hit = 0;
  for (const ref of unique.keys()) if (set.has(ref)) hit += 1;
  return { source: unique.size, imported: hit, planRows: expectedNew[entity] ?? null };
}

const entitySets = {
  customers: salesAccounts,
  contacts: salesContacts,
  products: salesProducts,
  quotes: quotesRef,
  orders: ordersRef,
  locations: locationsRef,
  stockBalances: stockRefs,
  suppliers: suppliersRef,
  invoices: invoicesRef,
  payments: paymentsRef,
  creditNotes: creditNotesRef,
  supplierBills: billsRef,
};

const report = {};
let failed = false;
for (const entity of Object.keys(counts)) {
  if (entity === 'ordersLinkedToQuotes') continue;
  if (!entitySets[entity]) continue;
  const { source, imported } = countImported(entity, entitySets[entity]);
  const srcCount = counts[entity] ?? source;
  report[entity] = { source: srcCount, imported, planRows: expectedNew[entity] ?? source };
  if (imported !== source || source !== srcCount) {
    console.error(`count mismatch ${entity}`, report[entity]);
    failed = true;
  }
}

// Billing clients mirror customers
const custKeys = countImported('customers', clientsRef);
report.billingClients = { source: counts.customers, imported: custKeys.imported };
if (custKeys.imported !== counts.customers) {
  console.error('billing client count mismatch', report.billingClients);
  failed = true;
}

const samples = manifest.samples ?? {};

if (samples.partialInvoice?.id) {
  const ref = makeExternalRef('invoices', String(samples.partialInvoice.id));
  const invId = qry('import', 'billing_ref_lookup', { external_ref: ref }).find((r) => r.entity === 'invoice')?.id;
  const invRow = qry('billing', 'invoice_detail', { invoice_id: invId })[0];
  const pays = qry('billing', 'payments_list', { invoice_id: invId });
  if (!invId || !pays.length) {
    console.error('partial invoice missing', { ref, invRow, pays });
    failed = true;
  } else if (invRow?.status === 'paid' && !samples.partialInvoice.expectFull) {
    /* partial may show open or partial depending on totals */
  }
}

if (samples.fullPaidInvoice?.id) {
  const ref = makeExternalRef('invoices', String(samples.fullPaidInvoice.id));
  const invId = qry('import', 'billing_ref_lookup', { external_ref: ref }).find((r) => r.entity === 'invoice')?.id;
  const invRow = qry('billing', 'invoice_detail', { invoice_id: invId })[0];
  if (invRow?.status !== 'paid') {
    console.error('full paid invoice not paid', invRow);
    failed = true;
  }
}

if (samples.openInvoice?.id) {
  const ref = makeExternalRef('invoices', String(samples.openInvoice.id));
  const invId = qry('import', 'billing_ref_lookup', { external_ref: ref }).find((r) => r.entity === 'invoice')?.id;
  const invRow = qry('billing', 'invoice_detail', { invoice_id: invId })[0];
  if (!invId || invRow?.status === 'paid') {
    console.error('open invoice should stay unpaid', invRow);
    failed = true;
  }
}

if (samples.installmentInvoice?.id) {
  const ref = makeExternalRef('invoices', String(samples.installmentInvoice.id));
  const invId = qry('import', 'billing_ref_lookup', { external_ref: ref }).find((r) => r.entity === 'invoice')?.id;
  const invRow = qry('billing', 'invoice_detail', { invoice_id: invId })[0];
  const pays = qry('billing', 'payments_list', { invoice_id: invId });
  if (pays.length < 2) {
    console.error('expected >=2 installment payments', pays.length);
    failed = true;
  } else if (samples.installmentInvoice.expectPartial && invRow) {
    const paid = pays.reduce((s, p) => s + Number(p.amount_minor ?? 0), 0);
    if (paid >= Number(invRow.total_minor ?? 0) || invRow.status === 'paid') {
      console.error('installment invoice should stay partially paid', { paid, total: invRow.total_minor, status: invRow.status });
      failed = true;
    }
    if (invRow.status !== 'partial' && paid > 0 && paid < Number(invRow.total_minor ?? 0)) {
      console.error('expected partial invoice status', invRow.status);
      failed = true;
    }
  }
}

if ((counts.ordersLinkedToQuotes ?? 0) > 0) {
  const postPlan = buildPlan({
    preset: 'dolibarr',
    tables: Object.fromEntries(Object.entries(tables).filter(([, v]) => v?.rows?.length)),
    refs,
  });
  const linked = postPlan.rows.find(
    (r) => r.entity === 'orders' && r.payload?.quote_external_ref && r.classification !== 'error',
  );
  if (!linked?.externalRef || !ordersRef.has(linked.externalRef)) {
    console.error('linked order not imported', linked?.externalRef);
    failed = true;
  }
}

if (samples.stock?.sku) {
  const prodRef = makeExternalRef('products', String(samples.stock.productId));
  const prodId = qry('import', 'sales_ref_lookup', { external_ref: prodRef }).find((r) => r.kind === 'product')?.id;
  const items = qry('inventory', 'stock_list', { limit: 200, q: samples.stock.sku }).filter(
    (it) => it.sku === samples.stock.sku,
  );
  if (!prodId || !items.length) {
    console.error('stock sample product missing', { prodRef, items: items.length });
    failed = true;
  } else if (samples.stock.warehouseRef) {
    const locCode = importLocationCode(samples.stock.warehouseRef);
    const locId = locationsByCode.get(locCode);
    const atLoc = qry('inventory', 'stock_list', { limit: 50, q: samples.stock.sku, location_id: locId }).find(
      (it) => it.sku === samples.stock.sku,
    );
    const onHand = Number(atLoc?.on_hand ?? 0);
    if (!locId || !atLoc || Math.abs(onHand - samples.stock.qty) > 0.01) {
      console.error('per-location stock mismatch', { locCode, want: samples.stock.qty, got: onHand, locId });
      failed = true;
    }
  } else {
    const onHand = Number(items[0].on_hand ?? items[0].available ?? 0);
    if (Math.abs(onHand - samples.stock.qty) > 0.01) {
      console.error('stock qty mismatch', { want: samples.stock.qty, got: onHand });
      failed = true;
    }
  }
}

// Spot-check first exported invoice totals
const invPlan = buildPlan({
  preset: 'dolibarr',
  tables: { invoices: tables.invoices },
  refs,
}).rows.find((r) => r.entity === 'invoices' && r.classification !== 'error');
if (invPlan?.externalRef) {
  const invId = qry('import', 'billing_ref_lookup', { external_ref: invPlan.externalRef }).find(
    (r) => r.entity === 'invoice',
  )?.id;
  const invRow = qry('billing', 'invoice_detail', { invoice_id: invId })[0];
  const wantMinor = Number(invPlan.payload?.total_minor ?? 0);
  if (invRow && wantMinor > 0 && Math.abs((invRow.total_minor ?? 0) - wantMinor) > 2) {
    console.error('invoice total mismatch', { ref: invPlan.externalRef, wantMinor, got: invRow.total_minor });
    failed = true;
  }
}

if ((counts.creditNotes ?? 0) < 2) {
  console.error('expected >=2 credit notes in export', counts.creditNotes);
  failed = true;
}
function checkCreditNoteSample(sample, label) {
  if (!sample?.id) return;
  const ref = makeExternalRef('creditNotes', String(sample.id));
  if (!creditNotesRef.has(ref)) {
    console.error(`${label} credit note not imported`, ref);
    failed = true;
    return;
  }
  const cnId = qry('import', 'billing_ref_lookup', { external_ref: ref }).find((r) => r.entity === 'credit_note')?.id;
  const srcInvRef = sample.sourceInvoiceId ? makeExternalRef('invoices', String(sample.sourceInvoiceId)) : '';
  const srcInvId = srcInvRef
    ? qry('import', 'billing_ref_lookup', { external_ref: srcInvRef }).find((r) => r.entity === 'invoice')?.id
    : '';
  const cnRow = cnId ? qry('billing', 'credit_notes_list', { limit: 500 }).find((r) => r.id === cnId) : null;
  const wantMinor = Math.round(Number(sample.amount ?? 120) * 100);
  if (!cnRow || (srcInvId && cnRow.invoice_id !== srcInvId)) {
    console.error(`${label} credit note invoice link missing`, { ref, cnId, srcInvId, got: cnRow?.invoice_id });
    failed = true;
  } else if (wantMinor > 0 && Math.abs(Number(cnRow.amount_minor ?? 0) - wantMinor) > 2) {
    console.error(`${label} credit note amount mismatch`, { wantMinor, got: cnRow.amount_minor });
    failed = true;
  }
}
checkCreditNoteSample(
  samples.creditNoteId
    ? { id: samples.creditNoteId, sourceInvoiceId: samples.creditNoteSourceInvoiceId, amount: samples.creditNoteAmount }
    : null,
  'first',
);
checkCreditNoteSample(
  samples.creditNote2Id
    ? { id: samples.creditNote2Id, sourceInvoiceId: samples.creditNote2SourceInvoiceId, amount: samples.creditNote2Amount }
    : null,
  'second',
);
if ((manifest.creditNotes ?? 0) < 2) {
  console.error('expected >=2 credit notes seeded', manifest.creditNotes);
  failed = true;
}

function checkStockAtWarehouse(sample, label) {
  if (!sample?.sku) {
    console.error(`${label} stock sample missing from manifest`);
    failed = true;
    return;
  }
  const prodRef = makeExternalRef('products', String(sample.productId));
  const prodId = qry('import', 'sales_ref_lookup', { external_ref: prodRef }).find((r) => r.kind === 'product')?.id;
  if (!sample.warehouseRef) {
    console.error(`${label} stock sample missing warehouseRef`);
    failed = true;
    return;
  }
  const locCode = importLocationCode(sample.warehouseRef);
  const locId = locationsByCode.get(locCode);
  const atLoc = qry('inventory', 'stock_list', { limit: 50, q: sample.sku, location_id: locId }).find(
    (it) => it.sku === sample.sku,
  );
  const onHand = Number(atLoc?.on_hand ?? 0);
  if (!prodId || !locId || !atLoc || Math.abs(onHand - sample.qty) > 0.01) {
    console.error(`${label} per-location stock mismatch`, { locCode, want: sample.qty, got: onHand, locId });
    failed = true;
  }
}
checkStockAtWarehouse(samples.stock, 'east');
checkStockAtWarehouse(samples.stockWest, 'west');

const outPath = path.join(exportDir, 'verify-report.json');

fs.writeFileSync(outPath, JSON.stringify({ report, creditNotesSeeded: manifest.creditNotes ?? 0 }, null, 2));
console.log('verify-report', report);
if (failed) process.exit(1);
console.log('verify ok');