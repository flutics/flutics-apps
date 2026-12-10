#!/usr/bin/env node
// Reads the demo company through flutics queries and checks the story is coherent:
// counts, links between apps, invoice arithmetic and every Command Center KPI.
// Exits non-zero on the first failed section (all failures are printed).
import { Cli } from './lib.mjs';

const argv = process.argv.slice(2);
const wi = argv.indexOf('--workspace');
const workspace = wi >= 0 ? argv[wi + 1] : process.env.FLUTICS_WORKSPACE;
if (!workspace) {
  console.error('uso: node scripts/demo-company/check.mjs --workspace <slug>');
  process.exit(2);
}
const cli = new Cli(workspace);
let failures = 0;
const n = (v) => Number(v ?? 0);
function ok(label, cond, detail = '') {
  if (cond) console.log(`ok   ${label}`);
  else { console.log(`FAIL ${label}${detail ? ` — ${detail}` : ''}`); failures++; }
}
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

const [items, accounts, contacts, products, orders, quotes, opps, activities, drafts, bills, campaigns, contracts, people, candidates] = await Promise.all([
  cli.queryAll('inventory', 'stock_list', {}),
  cli.query('sales', 'accounts_list', { limit: 200 }),
  cli.query('sales', 'contacts_list', { limit: 200 }),
  cli.query('sales', 'products_list', { limit: 200 }),
  cli.queryAll('sales', 'orders_list', {}),
  cli.query('sales', 'quotes_list', { limit: 200 }),
  cli.query('sales', 'pipeline'),
  cli.query('sales', 'activities_list', {}),
  cli.query('inventory', 'drafts_list', { status: 'all' }),
  cli.query('billing', 'bills_list', { limit: 1000 }),
  cli.query('marketing', 'campaigns_list', { limit: 500 }),
  cli.query('legal', 'contracts_list', { limit: 500 }),
  cli.query('people', 'people_list', { limit: 500 }),
  cli.query('people', 'candidates_list', { limit: 500 }),
]);
const workOrders = await cli.queryAll('production', 'work_orders_list', {});
const shipments = await cli.queryAll('shipping', 'shipments_list', {});
const invoices = await cli.queryAll('billing', 'invoices_list', {});

// ------------------------------------------------------------------ totals
ok('catálogo com pelo menos 40 SKUs', items.length >= 40, `${items.length}`);
ok('pelo menos 30 empresas', accounts.length >= 30, `${accounts.length}`);
ok('pelo menos 60 contatos', contacts.length >= 60, `${contacts.length}`);
ok('pelo menos 35 pedidos', orders.length >= 35, `${orders.length}`);
ok('pelo menos 30 oportunidades', opps.length >= 30, `${opps.length}`);
ok('pelo menos 30 orçamentos', quotes.length >= 30, `${quotes.length}`);
ok('pelo menos 70 atividades', activities.length >= 70, `${activities.length}`);
ok('pelo menos 25 faturas', invoices.length >= 25, `${invoices.length}`);
ok('6 campanhas', campaigns.length >= 6, `${campaigns.length}`);
ok('pelo menos 10 contratos', contracts.length >= 10, `${contracts.length}`);
ok('15 pessoas na equipe', people.length >= 15, `${people.length}`);
ok('candidatos cadastrados', candidates.length >= 3, `${candidates.length}`);
ok('pelo menos 8 fornecedores', (await cli.query('inventory', 'suppliers_list')).length >= 8);

const statuses = new Set(orders.map((o) => o.status));
for (const s of ['draft', 'cancelled', 'confirmed', 'in_fulfillment', 'shipped', 'delivered', 'closed']) {
  ok(`pedido no estado ${s}`, statuses.has(s));
}

// ------------------------------------------------------------------ links
const accountIds = new Set(accounts.map((a) => a.id));
const contactIds = new Set(contacts.map((c) => c.id));
const productById = new Map(products.map((p) => [p.id, p]));
const itemById = new Map(items.map((i) => [i.id, i]));
const orderById = new Map(orders.map((o) => [o.id, o]));
const orderNumbers = new Set(orders.map((o) => o.number));

ok('todo pedido aponta para uma empresa existente', orders.every((o) => accountIds.has(o.account_id)));
let badProductLink = 0;
let badBom = 0;
for (const p of products) {
  if (!p.inventory_item_id || !itemById.has(p.inventory_item_id)) badProductLink++;
  if (p.make_policy === 'make') {
    const bom = await cli.query('sales', 'product_bom_list', { product_id: p.id });
    if (!bom.length || bom.some((b) => !itemById.has(b.component_item_id))) badBom++;
  }
}
ok('todo produto aponta para um item de estoque existente', badProductLink === 0, `${badProductLink} sem item`);
ok('todo produto make tem BOM com componentes existentes', badBom === 0, `${badBom} produtos`);

let badOrderLine = 0;
for (const o of orders) {
  const lines = await cli.query('sales', 'order_lines', { order_id: o.id });
  if (!lines.length) badOrderLine++;
  for (const l of lines) if (!productById.has(l.product_id)) badOrderLine++;
}
ok('todo pedido tem linhas e todo produto da linha existe', badOrderLine === 0, `${badOrderLine}`);

const lineIds = new Set();
for (const o of orders) for (const l of await cli.query('sales', 'order_lines', { order_id: o.id })) lineIds.add(l.id);

ok('toda ordem de produção aponta para um pedido existente', workOrders.every((w) => !w.sales_order_ref || orderNumbers.has(w.sales_order_ref)));
ok('toda ordem de produção aponta para uma linha existente', workOrders.every((w) => !w.sales_order_line_id || lineIds.has(w.sales_order_line_id)));
ok('toda remessa aponta para um pedido existente', shipments.every((s) => !s.sales_order_ref || orderNumbers.has(s.sales_order_ref)));
ok('toda fatura aponta para um pedido existente', invoices.every((i) => !i.sales_order_id || orderById.has(i.sales_order_id)));

// Equipment orders past draft must come from an accepted quote linked to a won opportunity,
// with the same line values in quote and order.
const oppById = new Map(opps.map((o) => [o.id, o]));
const orderByQuoteId = new Map(orders.filter((o) => o.quote_id).map((o) => [o.quote_id, o]));
const linesByOrder = new Map();
for (const o of orders) linesByOrder.set(o.id, await cli.query('sales', 'order_lines', { order_id: o.id }));
let equipmentOrders = 0;
let noQuote = 0;
let badQuoteStatus = 0;
let badQuoteTotal = 0;
let badQuoteOpp = 0;
let badQuoteLines = 0;
let badOppValue = 0;
for (const o of orders) {
  if (['draft', 'cancelled'].includes(o.status)) continue;
  const lines = linesByOrder.get(o.id);
  if (!lines.some((l) => productById.get(l.product_id)?.make_policy === 'make')) continue;
  equipmentOrders++;
  if (!o.quote_id) { noQuote++; continue; }
  const quote = (await cli.query('sales', 'quote_detail', { quote_id: o.quote_id }))[0];
  if (!quote || quote.status !== 'accepted') { badQuoteStatus++; continue; }
  if (n(quote.total_minor) !== n(o.total_minor)) badQuoteTotal++;
  const opp = oppById.get(quote.opportunity_id);
  if (!opp || opp.stage !== 'won') badQuoteOpp++;
  else if (n(opp.value_minor) !== n(o.total_minor)) badOppValue++;
  const qLines = (await cli.query('sales', 'quote_lines_list', { quote_id: o.quote_id })).sort((a, b) => a.line_no - b.line_no);
  const oLines = [...lines].sort((a, b) => a.line_no - b.line_no);
  if (qLines.length !== oLines.length) badQuoteLines++;
  else for (let i = 0; i < qLines.length; i++) {
    const q = qLines[i];
    const l = oLines[i];
    if (q.product_id !== l.product_id || n(q.qty) !== n(l.qty) || n(q.unit_price_minor) !== n(l.unit_price_minor) || n(q.discount_bp) !== n(l.discount_bp)) badQuoteLines++;
  }
}
ok('pelo menos 25 pedidos de equipamento fora de rascunho', equipmentOrders >= 25, `${equipmentOrders}`);
ok('pedido de equipamento fora de rascunho tem orçamento de origem', noQuote === 0, `${noQuote} sem orçamento`);
ok('orçamento de origem está aceito', badQuoteStatus === 0, `${badQuoteStatus} fora de aceito`);
ok('total do pedido é igual ao total do orçamento', badQuoteTotal === 0, `${badQuoteTotal} divergentes`);
ok('valor da oportunidade é igual ao total do pedido', badOppValue === 0, `${badOppValue} divergentes`);
ok('orçamento de origem aponta para oportunidade ganha', badQuoteOpp === 0, `${badQuoteOpp} sem oportunidade ganha`);
ok('itens, quantidades, preços e descontos do orçamento batem com o pedido', badQuoteLines === 0, `${badQuoteLines} divergentes`);
const acceptedQuotes = quotes.filter((q) => q.status === 'accepted');
ok('pelo menos 24 orçamentos aceitos', acceptedQuotes.length >= 24, `${acceptedQuotes.length}`);
ok('todo orçamento aceito gerou um pedido', acceptedQuotes.every((q) => orderByQuoteId.has(q.id)), `${acceptedQuotes.filter((q) => !orderByQuoteId.has(q.id)).length} sem pedido`);

// Technical visits: done, due soon and overdue.
const visits = activities.filter((a) => a.kind === 'visit' && a.subject.startsWith('Visita técnica'));
const dueDay = (a) => (a.due_at ? a.due_at.slice(0, 10) : '');
ok('pelo menos 12 visitas técnicas', visits.length >= 12, `${visits.length}`);
ok('visita técnica concluída', visits.some((v) => v.done_at), `${visits.filter((v) => v.done_at).length} concluídas`);
ok('visita técnica atrasada', visits.some((v) => !v.done_at && dueDay(v) < today), `${visits.filter((v) => !v.done_at && dueDay(v) < today).length} atrasadas`);
ok('visita técnica a vencer', visits.some((v) => !v.done_at && dueDay(v) >= today && dueDay(v) <= addDays(today, 7)), `${visits.filter((v) => !v.done_at && dueDay(v) >= today && dueDay(v) <= addDays(today, 7)).length} a vencer`);

// ------------------------------------------------------------------ invoice arithmetic
let badLines = 0;
let badInstallments = 0;
let badPaid = 0;
let badStatus = 0;
for (const inv of invoices) {
  const [lines, installments, payments] = await Promise.all([
    cli.query('billing', 'invoice_lines_list', { invoice_id: inv.id }),
    cli.query('billing', 'installments_list', { invoice_id: inv.id }),
    cli.query('billing', 'payments_list', { invoice_id: inv.id }),
  ]);
  const total = n(inv.total_minor);
  const lineSum = lines.reduce((s, l) => s + n(l.line_total_minor), 0);
  const instSum = installments.reduce((s, i) => s + n(i.amount_minor), 0);
  const paid = payments.filter((p) => p.status !== 'reversed').reduce((s, p) => s + n(p.amount_minor), 0);
  const open = installments.filter((i) => i.status === 'open' || i.status === 'overdue').reduce((s, i) => s + n(i.amount_minor), 0);
  if (lineSum !== total) badLines++;
  if (instSum !== total) badInstallments++;
  if (paid + open !== total || paid > total) badPaid++;
  const expected = open === 0 ? 'paid' : paid > 0 ? 'partial' : 'issued';
  if (inv.status !== expected && inv.status !== 'void') badStatus++;
}
ok('linhas de toda fatura somam o total', badLines === 0, `${badLines} faturas`);
ok('parcelas de toda fatura somam o total', badInstallments === 0, `${badInstallments} faturas`);
ok('pago + em aberto é igual ao total da fatura', badPaid === 0, `${badPaid} faturas`);
ok('situação da fatura bate com o pago e o em aberto', badStatus === 0, `${badStatus} faturas`);

// ------------------------------------------------------------------ business coverage
const stages = new Set(opps.map((o) => o.stage));
for (const s of ['lead', 'qualified', 'proposal', 'negotiation', 'won', 'lost']) ok(`oportunidade no estágio ${s}`, stages.has(s));
const quoteStatuses = new Set(quotes.map((q) => q.status));
for (const s of ['draft', 'sent', 'accepted', 'declined']) ok(`orçamento ${s}`, quoteStatuses.has(s));
ok('orçamento vencido com validade no passado', quotes.some((q) => q.status === 'sent' && q.valid_until < today));
const draftStatuses = new Set(drafts.map((d) => d.status));
for (const s of ['draft', 'approved', 'partially_received', 'received', 'cancelled']) ok(`minuta ${s}`, draftStatuses.has(s));
ok('minuta atrasada', drafts.some((d) => d.expected_on && d.expected_on < today && !['received', 'cancelled'].includes(d.status)));
ok('minuta a vencer', drafts.some((d) => d.expected_on && d.expected_on >= today && d.expected_on <= addDays(today, 3) && !['received', 'cancelled'].includes(d.status)));
ok('conta a pagar quitada', bills.some((b) => b.status === 'paid'));
ok('conta a pagar atrasada', bills.some((b) => b.status === 'open' && b.due < today));
ok('conta a pagar a vencer', bills.some((b) => b.status === 'open' && b.due >= today && b.due <= addDays(today, 3)));
const woStages = new Set(workOrders.map((w) => w.stage));
ok('ordem de produção planejada', woStages.has('planejada'));
ok('ordem de produção em andamento', woStages.has('producao'));
ok('ordem de produção concluída', woStages.has('concluida'));
const shipStages = new Set(shipments.map((s) => s.stage));
ok('remessa em separação/coleta', shipStages.has('separar') || shipStages.has('coleta') || shipStages.has('embalar'));
ok('remessa em trânsito', shipStages.has('transito'));
ok('remessa entregue', shipStages.has('entregue'));

// ------------------------------------------------------------------ Command Center
const health = await cli.query('command-center', 'area_health');
const areas = ['marketing', 'sales', 'billing', 'purchasing', 'inventory', 'production', 'shipping', 'hr', 'legal'];
for (const area of areas) {
  const row = health.find((h) => h.slug === area);
  ok(`${area}: visível e com itens ativos`, row?.visible === true && n(row?.active) > 0, JSON.stringify(row));
  ok(`${area}: item atrasado`, row?.visible === true && n(row?.overdue) > 0, JSON.stringify(row));
  ok(`${area}: item a vencer`, row?.visible === true && n(row?.due_soon) > 0, JSON.stringify(row));
}
const pipeline = await cli.queryAll('command-center', 'order_pipeline', {});
const pipelineStage = (r) => {
  if (r.status === 'closed') return 'closed';
  if (r.status === 'delivered') return 'billing';
  if (r.status === 'shipped') return 'shipping';
  if (r.status === 'in_fulfillment') {
    const shipped = n(r.shipments);
    return shipped > 0 && n(r.shipments_delivered) < shipped ? 'shipping' : 'production';
  }
  return 'confirmed';
};
const pipeStages = new Set(pipeline.map(pipelineStage));
for (const s of ['confirmed', 'production', 'shipping', 'billing', 'closed']) ok(`funil com pedido em ${s}`, pipeStages.has(s));
for (const s of ['confirmed', 'in_fulfillment', 'shipped', 'delivered', 'closed']) ok(`pedido no estado ${s} no funil`, new Set(pipeline.map((p) => p.status)).has(s));

function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

console.log(failures === 0 ? '\ncheck: ok' : `\ncheck: ${failures} falha(s)`);
process.exit(failures === 0 ? 0 : 1);
