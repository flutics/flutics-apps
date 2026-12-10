#!/usr/bin/env node
// Row counts used to prove a second demo run creates nothing. Reads through the CLI only.
import { Cli } from './lib.mjs';

const argv = process.argv.slice(2);
const wi = argv.indexOf('--workspace');
const workspace = wi >= 0 ? argv[wi + 1] : process.env.FLUTICS_WORKSPACE;
if (!workspace) {
  console.error('uso: node scripts/demo-company/counts.mjs --workspace <slug>');
  process.exit(2);
}
const cli = new Cli(workspace);
const count = async (app, id, args = {}) => (await cli.query(app, id, args)).length;

const out = {
  items: await count('inventory', 'stock_list', { limit: 200 }),
  suppliers: await count('inventory', 'suppliers_list'),
  drafts: await count('inventory', 'drafts_list', { status: 'all' }),
  accounts: await count('sales', 'accounts_list', { limit: 200 }),
  contacts: await count('sales', 'contacts_list', { limit: 200 }),
  products: await count('sales', 'products_list', { limit: 200 }),
  orders: await count('sales', 'orders_list', { limit: 200 }),
  quotes: await count('sales', 'quotes_list', { limit: 200 }),
  opportunities: await count('sales', 'pipeline'),
  leads: await count('sales', 'leads_list', { limit: 200 }),
  activities: await count('sales', 'activities_list'),
  invoices: await count('billing', 'invoices_list', { limit: 200 }),
  bills: await count('billing', 'bills_list', { limit: 1000 }),
  workOrders: await count('production', 'work_orders_list', { limit: 200 }),
  shipments: await count('shipping', 'shipments_list', { limit: 200 }),
  campaigns: await count('marketing', 'campaigns_list', { limit: 200 }),
  channelMetrics: await count('marketing', 'channel_metrics_list', { from: '2020-01-01', to: '2030-01-01', limit: 5000 }),
  contracts: await count('legal', 'contracts_list', { limit: 200 }),
  obligations: await count('legal', 'obligations_due', { until: '2030-01-01' }),
  matters: await count('legal', 'matters_list'),
  people: await count('people', 'people_list', { limit: 500 }),
  candidates: await count('people', 'candidates_list', { limit: 200 }),
  timeOff: await count('people', 'time_off_list'),
};
console.log(JSON.stringify(out, Object.keys(out).sort()));
