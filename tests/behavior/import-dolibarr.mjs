#!/usr/bin/env node
/**
 * End-to-end Dolibarr import via real CLI + dolibarr.ts engine.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The engine only needs t() from the browser i18n bundle, which Node cannot load: labels stay as their keys here.
registerHooks({
  resolve: (spec, ctx, next) =>
    spec === './i18n' ? { url: 'data:text/javascript,export const t = (k) => k', shortCircuit: true } : next(spec, ctx),
});
const {
  buildPlan,
  errorsToCsv,
  fetchAllRefs,
  parseCsv,
  runImport,
} = await import('../../apps/import/src/dolibarr.ts');

const fixtureDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../apps/import/src/fixtures/dolibarr',
);

function loadFixture(name, suffix) {
  const numeric = String(suffix).replace(/\D/g, '') || '99';
  return readFileSync(path.join(fixtureDir, name), 'utf8')
    .replaceAll('{S}', suffix)
    .replaceAll('{N}', numeric);
}

function tablesFromExportFixtures(suffix, locale = 'en') {
  const prefix = locale === 'pt' ? 'pt' : 'en';
  return {
    customers: parseCsv(loadFixture(`${prefix}-customers.csv`, suffix)),
    contacts: parseCsv(loadFixture(`${prefix}-contacts.csv`, suffix)),
    products: parseCsv(loadFixture(`${prefix}-products.csv`, suffix)),
    invoices: parseCsv(loadFixture(`${prefix}-invoices.csv`, suffix)),
    payments: parseCsv(loadFixture(`${prefix}-payments.csv`, suffix)),
  };
}

const CLI = process.env.FLUTICS_CLI ?? 'flutics';
const WS = process.env.FLUTICS_WORKSPACE ?? 'acme-ops';
const suffix = process.argv[2] ?? String(Date.now());

function run(args) {
  return execFileSync(CLI, args, { encoding: 'utf8', env: { ...process.env, FLUTICS_WORKSPACE: WS } });
}

function parseJson(out) {
  return JSON.parse(out);
}

function act(id, args) {
  const out = run(['action', 'import', id, '--args', JSON.stringify(args)]);
  const j = parseJson(out);
  return { row_count: j.row_count ?? j.rows?.[0]?.row_count };
}

function qryImport(id, args = {}) {
  const out = run(['query', 'import', id, '--args', JSON.stringify(args)]);
  return parseJson(out).rows ?? [];
}

function qryBilling(id, args = {}) {
  const out = run(['query', 'billing', id, '--args', JSON.stringify(args)]);
  return parseJson(out).rows ?? [];
}

function qryInventory(id, args = {}) {
  const out = run(['query', 'inventory', id, '--args', JSON.stringify(args)]);
  return parseJson(out).rows ?? [];
}

const io = {
  action: async (id, args) => act(id, args),
  query: async (id, args) => {
    const rows = qryImport(id, args);
    return { rows, truncated: rows.length >= 500 };
  },
};

function csv(lines) {
  return lines.join('\n');
}

const tablesParsed = {
  customers: parseCsv(
    csv([
      'Id;Nome;Email;Prof id 1',
      `c${suffix};Empresa ${suffix};imp.${suffix}@example.test;1234567800019${suffix.slice(-2)}`,
    ]),
  ),
  contacts: parseCsv(
    csv([
      'Id;Nome;Email;Socid',
      `p${suffix};Contato ${suffix};contato.${suffix}@example.test;c${suffix}`,
    ]),
  ),
  products: parseCsv(csv(['Id;Ref;Label;Price', `pr${suffix};SKU-${suffix};Produto ${suffix};1.234,56`])),
  invoices: parseCsv(
    csv([
      'Id;Ref;Total TTC;Socid;Status;Paye;Date',
      `i${suffix};NF-${suffix};1.234,56;c${suffix};Pago;0;15/01/2024`,
      `i2${suffix};NF2-${suffix};500,00;c${suffix};Não pago;0;16/01/2024`,
    ]),
  ),
  payments: parseCsv(
    csv(['Id;Ref;Amount;Fk_facture;Date', `py${suffix};PAY-${suffix};1.234,56;i${suffix};20/01/2024`]),
  ),
};

async function refCount() {
  let sales = 0;
  let billing = 0;
  let o = 0;
  for (;;) {
    const rows = qryImport('sales_refs_page', { limit: 500, offset: o });
    sales += rows.length;
    if (rows.length < 500) break;
    o += 500;
  }
  o = 0;
  for (;;) {
    const rows = qryImport('billing_refs_page', { limit: 500, offset: o });
    billing += rows.length;
    if (rows.length < 500) break;
    o += 500;
  }
  return { sales, billing };
}

async function runExportFixturesScenario(suffix) {
  const S = `ex${suffix}`;
  const tablesParsedFx = tablesFromExportFixtures(S);
  let refs = await fetchAllRefs(io);
  let plan = buildPlan({ preset: 'dolibarr', tables: tablesParsedFx, refs });
  expectStats(plan, {
    customers: { new: 3, errors: 1 },
    products: { new: 1, errors: 1 },
    invoices: { new: 5, errors: 3 },
    payments: { new: 4 },
  });
  const res1 = await runImport(plan, io, undefined, refs);
  if (res1.failed) {
    console.error('fixtures import failed', res1.errors);
    process.exit(1);
  }
  const errCsv = errorsToCsv(res1.errors);
  if (!errCsv.includes('Customer not found') || !errCsv.includes('Duplicate key in the file')) {
    console.error('errorsToCsv missing expected rows', errCsv);
    process.exit(1);
  }

  const invPaidRef = `dolibarr:invoice:302${S}`;
  const invPaidId = qryImport('billing_ref_lookup', { external_ref: invPaidRef }).find((r) => r.entity === 'invoice')?.id;
  const invPaidRow = qryBilling('invoice_detail', { invoice_id: invPaidId })[0];
  if (invPaidRow?.status !== 'paid' || invPaidRow?.total_minor !== 55000) {
    console.error('paid invoice mismatch', invPaidRow);
    process.exit(1);
  }

  const invOpenId = qryImport('billing_ref_lookup', { external_ref: `dolibarr:invoice:301${S}` }).find((r) => r.entity === 'invoice')
    ?.id;
  const paymentsOnOpen = qryBilling('payments_list', { invoice_id: invOpenId });
  if (!paymentsOnOpen.some((p) => p.amount_minor === 15000)) {
    console.error('partial payment missing', paymentsOnOpen);
    process.exit(1);
  }

  const mid = await refCount();
  refs = await fetchAllRefs(io);
  plan = buildPlan({ preset: 'dolibarr', tables: tablesParsedFx, refs });
  const res2 = await runImport(plan, io, undefined, refs);
  if (res2.failed) {
    console.error('fixtures reimport failed', res2.errors);
    process.exit(1);
  }
  const after = await refCount();
  if (after.sales !== mid.sales || after.billing !== mid.billing) {
    console.error('fixtures duplicate refs', { mid, after });
    process.exit(1);
  }
  console.log('import-dolibarr-fixtures-ok', S);
}

async function runSupplierBillScenario(suffix) {
  const S = `vb${suffix}`;
  const supRef = `dolibarr:supplier:vs${S}`;
  const billRef = `dolibarr:supplier_bill:vb${S}`;
  const tables = {
    suppliers: parseCsv(
      csv([
        'Id;Nome;Código de fornecedor;E-mail;Estado',
        `vs${S};Fornecedor Vb ${S};VC-${S};vb.${S}@example.test;Ativo`,
        `vsbad;;vb.bad@example.test;Ativo`,
      ]),
    ),
    supplierBills: parseCsv(
      csv([
        'Id;Ref. fatura fornecedor;Fornecedor;Invoice number;Invoice date;Data Vencimento;Total;Pago completamente;Status',
        `vb${S};REF-${S};Fornecedor Vb ${S};DOC-${S};01/02/2024;01/03/2024;999,99;0;Não pago`,
        `vb-bad;REF-BAD;;;01/02/2024;01/03/2024;-1,00;0;Cancelada`,
      ]),
    ),
  };
  let refs = await fetchAllRefs(io);
  let plan = buildPlan({ preset: 'dolibarr', tables, refs });
  expectStats(plan, {
    suppliers: { new: 1, errors: 1 },
    supplierBills: { new: 1, errors: 1 },
  });
  const res1 = await runImport(plan, io, undefined, refs);
  if (res1.failed) {
    console.error('supplier/bill import failed', res1.errors);
    process.exit(1);
  }

  const supId = qryInventory('supplier_external_ref', { external_ref: supRef })[0]?.id;
  const billId = qryBilling('external_refs', { external_ref: billRef }).find((r) => r.entity === 'bill')?.id;
  if (!supId || !billId) {
    console.error('missing supplier/bill refs', { supId, billId });
    process.exit(1);
  }
  const billMatch = qryBilling('bills_list', {}).find((r) => r.id === billId);
  if (billMatch?.status !== 'open' || billMatch?.amount_minor !== 99999) {
    console.error('bill row mismatch', billMatch);
    process.exit(1);
  }

  refs = await fetchAllRefs(io);
  plan = buildPlan({ preset: 'dolibarr', tables, refs });
  const res2 = await runImport(plan, io, undefined, refs);
  if (res2.failed) {
    console.error('supplier/bill reimport failed', res2.errors);
    process.exit(1);
  }
  console.log('import-dolibarr-supplier-bill-ok', S);
}

async function runExportFixturesPtScenario(suffix) {
  const S = `pt${suffix}`;
  const tablesParsedFx = tablesFromExportFixtures(S, 'pt');
  if (tablesParsedFx.customers.headers[0] !== 'Id') {
    console.error('PT customers missing BOM/header', tablesParsedFx.customers.headers[0]);
    process.exit(1);
  }
  if (tablesParsedFx.customers.delimiter !== ';') {
    console.error('PT delimiter mismatch', tablesParsedFx.customers.delimiter);
    process.exit(1);
  }
  let refs = await fetchAllRefs(io);
  let plan = buildPlan({ preset: 'dolibarr', tables: tablesParsedFx, refs });
  expectStats(plan, {
    customers: { new: 2 },
    products: { new: 1 },
    invoices: { new: 2 },
    payments: { new: 1 },
  });
  const res1 = await runImport(plan, io, undefined, refs);
  if (res1.failed) {
    console.error('PT fixtures import failed', res1.errors);
    process.exit(1);
  }

  const invPaidRef = `dolibarr:invoice:302${S}`;
  const invPaidId = qryImport('billing_ref_lookup', { external_ref: invPaidRef }).find((r) => r.entity === 'invoice')?.id;
  const invPaidRow = qryBilling('invoice_detail', { invoice_id: invPaidId })[0];
  if (invPaidRow?.status !== 'paid' || invPaidRow?.total_minor !== 55000) {
    console.error('PT paid invoice mismatch', invPaidRow);
    process.exit(1);
  }
  const payments = qryBilling('payments_list', { invoice_id: invPaidId });
  if (!payments.some((p) => p.amount_minor === 55000)) {
    console.error('PT payment amount mismatch', payments);
    process.exit(1);
  }

  const mid = await refCount();
  refs = await fetchAllRefs(io);
  plan = buildPlan({ preset: 'dolibarr', tables: tablesParsedFx, refs });
  const res2 = await runImport(plan, io, undefined, refs);
  if (res2.failed) {
    console.error('PT fixtures reimport failed', res2.errors);
    process.exit(1);
  }
  const after = await refCount();
  if (after.sales !== mid.sales || after.billing !== mid.billing) {
    console.error('PT fixtures duplicate refs', { mid, after });
    process.exit(1);
  }
  console.log('import-dolibarr-fixtures-pt-ok', S);
}

function expectStats(plan, expected) {
  for (const [entity, exp] of Object.entries(expected)) {
    const s = plan.stats[entity];
    for (const [k, v] of Object.entries(exp)) {
      if (s[k] !== v) {
        console.error('preview stats mismatch', entity, k, { want: v, got: s[k], stats: plan.stats });
        process.exit(1);
      }
    }
  }
}

async function main() {
  const before = await refCount();
  let refs = await fetchAllRefs(io);
  let plan = buildPlan({ preset: 'dolibarr', tables: tablesParsed, refs });
  if (plan.rows.some((r) => r.classification === 'error')) {
    console.error(
      'plan errors',
      plan.rows.filter((r) => r.classification === 'error'),
    );
    process.exit(1);
  }
  const res1 = await runImport(plan, io, undefined, refs);
  if (res1.failed || res1.items.failed) {
    console.error('import failed', res1.errors);
    process.exit(1);
  }

  const acctRef = `dolibarr:customer:c${suffix}`;
  const salesAcct = qryImport('sales_ref_lookup', { external_ref: acctRef }).find((r) => r.kind === 'account');
  const billClient = qryImport('billing_ref_lookup', { external_ref: acctRef }).find((r) => r.entity === 'client');
  if (!salesAcct?.id || !billClient?.id) {
    console.error('missing customer refs', { salesAcct, billClient });
    process.exit(1);
  }

  const invRef = `dolibarr:invoice:i${suffix}`;
  const invId = qryImport('billing_ref_lookup', { external_ref: invRef }).find((r) => r.entity === 'invoice')?.id;
  if (!invId) {
    console.error('invoice not found');
    process.exit(1);
  }
  const invRow = qryBilling('invoice_detail', { invoice_id: invId })[0];
  if (invRow?.status !== 'paid' || !invRow?.closed_at) {
    console.error('invoice not paid/closed', invRow);
    process.exit(1);
  }
  if (invRow?.total_minor !== 123456) {
    console.error('invoice total mismatch', invRow?.total_minor);
    process.exit(1);
  }

  const inv2Ref = `dolibarr:invoice:i2${suffix}`;
  const inv2Id = qryImport('billing_ref_lookup', { external_ref: inv2Ref }).find((r) => r.entity === 'invoice')?.id;
  if (!inv2Id) {
    console.error('unpaid invoice not found');
    process.exit(1);
  }
  const inv2Row = qryBilling('invoice_detail', { invoice_id: inv2Id })[0];
  if (inv2Row?.status !== 'issued' || inv2Row?.closed_at) {
    console.error('unpaid invoice should stay issued without close', inv2Row);
    process.exit(1);
  }

  const clientRow = qryBilling('client_detail', { client_id: billClient.id })[0];
  if (clientRow?.sales_account_id !== salesAcct.id) {
    console.error('billing client not linked to sales account', clientRow?.sales_account_id, salesAcct.id);
    process.exit(1);
  }

  const mid = await refCount();
  refs = await fetchAllRefs(io);
  plan = buildPlan({ preset: 'dolibarr', tables: tablesParsed, refs });
  const res2 = await runImport(plan, io, undefined, refs);
  if (res2.failed) {
    console.error('reimport failed', res2.errors);
    process.exit(1);
  }
  const after = await refCount();
  if (after.sales !== mid.sales || after.billing !== mid.billing) {
    console.error('duplicate refs created', { mid, after });
    process.exit(1);
  }
  if (mid.sales <= before.sales || mid.billing <= before.billing) {
    console.error('expected new refs', { before, mid });
    process.exit(1);
  }
  console.log('import-dolibarr-ok', suffix);

  await runSupplierBillScenario(suffix);
  await runExportFixturesScenario(suffix);
  await runExportFixturesPtScenario(suffix);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});