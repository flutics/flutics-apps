#!/usr/bin/env node
/**
 * End-to-end Dolibarr import via real CLI + dolibarr.ts engine.
 */
import { execFileSync } from 'node:child_process';
import {
  buildPlan,
  fetchAllRefs,
  parseCsv,
  runImport,
} from '../../apps/import/src/dolibarr.ts';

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
  if (res1.failed) {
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
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});