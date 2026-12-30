#!/usr/bin/env node
/**
 * Dry-run + import Dolibarr CSV export into Flutics; optional idempotency re-run.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  buildPlan,
  fetchAllRefs,
  parseCsv,
  runImport,
} from '../../src/dolibarr.ts';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const exportDir = path.resolve(__dir, process.env.EXPORT_DIR ?? 'generated-export');
const CLI = process.env.FLUTICS_CLI ?? 'flutics';
const WS = process.env.FLUTICS_WORKSPACE ?? 'acme-ops';
const dryOnly = process.argv.includes('--dry-run');

function run(args) {
  return execFileSync(CLI, args, {
    encoding: 'utf8',
    env: { ...process.env, FLUTICS_WORKSPACE: WS },
  });
}

function act(id, args) {
  const j = JSON.parse(run(['action', 'import', id, '--args', JSON.stringify(args)]));
  return j.row_count ?? j.rows?.[0]?.row_count;
}

function qry(id, args = {}) {
  return JSON.parse(run(['query', 'import', id, '--args', JSON.stringify(args)])).rows ?? [];
}

const io = {
  action: async (id, args) => act(id, args),
  query: async (id, args) => {
    const rows = qry(id, args);
    return { rows, truncated: rows.length >= 500 };
  },
};

function loadTable(name) {
  const p = path.join(exportDir, `${name}.csv`);
  if (!fs.existsSync(p)) return null;
  return parseCsv(fs.readFileSync(p, 'utf8'));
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

for (const [k, v] of Object.entries(tables)) {
  if (!v?.rows?.length) delete tables[k];
}

const counts = JSON.parse(
  fs.readFileSync(path.join(exportDir, 'counts.json'), 'utf8'),
);

let refs = await fetchAllRefs(io);
let plan = buildPlan({ preset: 'dolibarr', tables, refs });
console.log('dry-run stats', plan.stats);

if (dryOnly) process.exit(0);

const res1 = await runImport(plan, io, undefined, refs);
if (res1.failed) {
  console.error('import failed', res1.errors.slice(0, 20));
  process.exit(1);
}
console.log('import pass1', {
  created: res1.created,
  updated: res1.updated,
  failed: res1.failed,
  items: res1.items,
});

const midSales = qry('sales_refs_page', { limit: 500 }).length;
const midBill = qry('billing_refs_page', { limit: 500 }).length;

refs = await fetchAllRefs(io);
plan = buildPlan({ preset: 'dolibarr', tables, refs });
const res2 = await runImport(plan, io, undefined, refs);
if (res2.failed) {
  console.error('idempotency import failed', res2.errors.slice(0, 10));
  process.exit(1);
}
const afterSales = qry('sales_refs_page', { limit: 500 }).length;
const afterBill = qry('billing_refs_page', { limit: 500 }).length;
if (afterSales < midSales || afterBill < midBill) {
  console.error('idempotency ref regression', { midSales, afterSales, midBill, afterBill });
  process.exit(1);
}

console.log('import pass2 idempotent ok', { midSales, afterSales, midBill, afterBill });
console.log('source counts', counts);