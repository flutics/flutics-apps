#!/usr/bin/env node
// Builds the Helioforma demo company through app actions only. Safe to run again:
// every create uses a stable id/client_ref or a natural-key lookup, and every
// transition checks the current state first.
import { Cli, RecordingCli, uid, mapPool, dayOffset, sleep } from './lib.mjs';
import { PlanRecorder } from './record.mjs';
import * as d from './data.mjs';

const argv = process.argv.slice(2);
function flag(name) {
  const i = argv.indexOf(name);
  if (i < 0) return undefined;
  return argv[i + 1];
}
const workspace = flag('--workspace') || process.env.FLUTICS_WORKSPACE;
const clearSample = argv.includes('--clear-sample');
const recordPath = flag('--record');
const stopAfter = Number(flag('--stop-after') ?? 0);
if (!workspace) {
  console.error('uso: node scripts/demo-company/run.mjs --workspace <slug> [--clear-sample] [--record plan.json] [--stop-after N]');
  process.exit(2);
}
if (recordPath && !clearSample) {
  console.error('modo --record exige --clear-sample para o replay começar num workspace limpo');
  process.exit(2);
}

const literalIds = new Set();
let recorder;
let cli = new Cli(workspace);
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const day = (n) => dayOffset(today, n);
const num = (v) => Number(v ?? 0);
const id = (key) => {
  const v = uid(`helioforma:${key}`);
  literalIds.add(v);
  return v;
};
const log = (msg) => console.log(`[demo] ${msg}`);
// Business dates are offsets from today; timestamps stay at noon UTC to compare cleanly.
const at = (offset) => `${day(offset)}T12:00:00Z`;

if (recordPath) {
  recorder = new PlanRecorder({ today, literalIds, recordingStartedMs: Date.now() });
  cli = new RecordingCli(workspace, recorder);
}
if (stopAfter > 0) {
  // Test hook: stop after N successful actions so the next run has to resume a half-built company.
  let done = 0;
  const action = cli.action.bind(cli);
  cli.action = async (...args) => {
    const row = await action(...args);
    if (++done >= stopAfter) {
      console.error(`[demo] parada de teste depois de ${done} ações`);
      process.exit(75);
    }
    return row;
  };
}
const offsetOf = (iso) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
// The order's business timeline, always quote <= confirmation <= production <= shipping <= delivery.
const timelineOf = (o) => {
  const promised = o.promised;
  return {
    confirmed: Math.min(promised - 30, -7),
    prodStart: Math.min(promised - 20, -3),
    prodEnd: Math.min(promised - 5, -2),
    shipped: Math.min(o.shipDue ?? promised, -1),
    delivered: Math.min(promised, -1),
  };
};
const quoteDateOf = (q) => {
  if (!q.order) return day(q.validDays - 15);
  const order = d.orders.find((o) => o.n === q.order);
  return day(timelineOf(order).confirmed - 15);
};
// Unit cost mirroring sales_snapshot_costs: a made-to-order BOM explodes into components, otherwise the item cost.
const lineCostOf = (sku) => {
  const it = d.itemBySku[sku];
  const bom = d.boms[sku];
  const cost = bom
    ? bom.reduce((sum, [component, qtyPer, scrap]) => sum + qtyPer * (1 + (scrap ?? 0) / 100) * d.itemBySku[component].cost, 0)
    : it.cost;
  return Math.round(cost);
};

async function waitFor(label, fn, ok, timeoutMs = 45000) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeoutMs) {
    last = await fn();
    if (ok(last)) return last;
    await sleep(700);
  }
  throw new Error(`Tempo esgotado esperando ${label} (último estado: ${JSON.stringify(last)})`);
}

async function all(app, qid, args = {}) {
  return cli.query(app, qid, args);
}

function byKey(rows, fn) {
  const m = new Map();
  for (const r of rows) m.set(fn(r), r);
  return m;
}
const skuByName = new Map(d.items.map((it) => [it.name, it.sku]));

// ---------------------------------------------------------------- clear sample
if (clearSample) {
  const apps = [
    ['shipping', 'clear_sample_data'],
    ['production', 'clear_sample_data'],
    ['sales', 'clear_sample_data'],
    ['inventory', 'clear_sample_data'],
    ['billing', 'clear_sample'],
    ['marketing', 'clear_sample_data'],
    ['legal', 'clear_sample_data'],
    ['people', 'clear_sample_data'],
    ['inbox', 'clear_demo'],
  ];
  for (const [app, action] of apps) {
    log(`limpando dados de exemplo de ${app}`);
    await cli.action(app, action, {});
  }
}

// ---------------------------------------------------------------- company settings
log('configurando a empresa');
await cli.action('billing', 'save_settings', {
  singleton: 'main', legal_name: d.company.legalName, trade_name: d.company.tradeName,
  country: 'BR', currency: 'BRL', locale: 'pt-BR', timezone: 'America/Sao_Paulo', tax_id_label: 'CNPJ',
  tax_id: d.company.taxId, address_line: d.company.street, city: d.company.city, state: d.company.uf,
  zip: d.company.postalCode, phone: d.company.phone, email: d.company.email, pix_key: d.company.taxId.replace(/\D/g, ''),
});
await cli.action('sales', 'save_settings', {
  currency: 'BRL', locale: 'pt-BR', timezone: 'America/Sao_Paulo', quote_validity_days: 15, require_full_reservation: false,
});
await cli.action('inventory', 'save_settings', {
  currency: 'BRL', locale: 'pt-BR', auto_draft_on_alert: true,
});

// ---------------------------------------------------------------- warehouses
log('locais de estoque');
let locations = byKey(await all('inventory', 'locations_list'), (r) => r.code);
for (const l of d.locations) {
  if (locations.has(l.code)) continue;
  await cli.action('inventory', 'save_location', { code: l.code, name: l.name, kind: l.kind, reservable: l.reservable, sort: l.sort });
}
locations = byKey(await all('inventory', 'locations_list'), (r) => r.code);
const loc = (key) => locations.get(d.locations.find((l) => l.key === key).code)?.id;

// ---------------------------------------------------------------- suppliers
log('fornecedores');
const supplierRows = await all('inventory', 'suppliers_list');
const supplierIds = new Set(supplierRows.map((r) => r.id));
const supplierId = (key) => id(`supplier:${key}`);
for (const s of d.suppliers) {
  if (supplierIds.has(supplierId(s.key))) continue;
  await cli.action('inventory', 'save_supplier', {
    id: id(`supplier:${s.key}`), name: s.name, trade_name: s.trade, category: s.category,
    city: s.city, email: s.email, status: 'active',
  });
}

// ---------------------------------------------------------------- items
log('itens de estoque (SKUs)');
let stockRows = await cli.queryAll('inventory', 'stock_list', {});
let stockBySku = byKey(stockRows, (r) => r.sku);
for (const it of d.items) {
  const known = stockBySku.get(it.sku);
  if (known) {
    // Repair items created before cost support or without a cost; a receipt's moving average wins.
    if (num(known.std_cost_minor) <= 0) {
      await cli.action('inventory', 'save_item', {
        sku: it.sku, name: it.name, std_cost_minor: it.cost,
      });
    }
    continue;
  }
  await cli.action('inventory', 'save_item', {
    sku: it.sku, name: it.name, kind: it.kind, uom: it.uom, category: it.category,
    min_qty: it.min, reorder_qty: it.reorder, std_cost_minor: it.cost,
  });
}
stockRows = await cli.queryAll('inventory', 'stock_list', {});
stockBySku = byKey(stockRows, (r) => r.sku);
const itemId = (sku) => stockBySku.get(sku)?.id;

// supplier items, prices, lead times and the preferred supplier of each mapped item
log('itens de fornecedor, preços e prazos');
const supplierItemRows = new Map();
for (const s of d.suppliers) supplierItemRows.set(s.key, await all('inventory', 'supplier_items_list', { supplier_id: supplierId(s.key) }));
for (const s of d.suppliers) {
  const mine = d.items.filter((it) => it.supplier === s.key);
  const rows = supplierItemRows.get(s.key);
  for (const it of mine) {
    const known = rows.find((r) => r.item_id === itemId(it.sku));
    if (known?.preferred) continue;
    await cli.action('inventory', 'save_supplier_item', {
      supplier_id: supplierId(s.key), item_id: itemId(it.sku), supplier_sku: `${s.trade.slice(0, 3).toUpperCase()}-${it.sku}`,
      price_minor: it.cost, moq: it.uom === 'kg' ? 100 : 10, pack_qty: it.uom === 'kg' ? 100 : 5,
      lead_time_days: s.lead, preferred: true,
    });
  }
}
// Re-read after the upserts so the first run also links the preferred supplier.
for (const s of d.suppliers) supplierItemRows.set(s.key, await all('inventory', 'supplier_items_list', { supplier_id: supplierId(s.key) }));
for (const s of d.suppliers) {
  const rows = supplierItemRows.get(s.key) ?? [];
  for (const it of d.items.filter((x) => x.supplier === s.key)) {
    const row = rows.find((r) => r.item_id === itemId(it.sku));
    if (row) await cli.action('inventory', 'set_preferred_supplier', { item_id: itemId(it.sku), supplier_item_id: row.id });
  }
}
for (const s of d.suppliers) {
  await cli.action('inventory', 'save_supplier_contact', {
    id: id(`supplier-contact:${s.key}`), supplier_id: supplierId(s.key), full_name: s.contact[0],
    email: s.contact[1], receives_drafts: true,
  });
}

// opening balances (client_ref makes a second run a harmless duplicate)
log('saldos iniciais de estoque');
for (const it of d.items.filter((x) => x.stock > 0)) {
  const row = stockBySku.get(it.sku);
  if (!row) throw new Error(`item não encontrado depois de criar: ${it.sku}`);
  if (num(row.on_hand) > 0) continue;
  await cli.action('inventory', 'post_movement', {
    kind: 'receipt', item_id: row.id, to_location_id: loc(it.loc), qty: it.stock,
    unit_cost_minor: it.cost, reason: 'Saldo inicial de implantação', client_ref: id(`receipt:${it.sku}`),
  }, { idem: true });
}
stockRows = await cli.queryAll('inventory', 'stock_list', {});
stockBySku = byKey(stockRows, (r) => r.sku);

// Services are sold, not stocked. Zero any balance an earlier version left behind.
log('zerando estoque de serviços');
for (const it of d.items.filter((x) => x.category === 'Serviços')) {
  await cli.action('inventory', 'clear_service_stock', { item_id: itemId(it.sku) });
}

log('reparando custos de movimentos antigos');
await cli.action('inventory', 'backfill_movement_costs', {});

// ---------------------------------------------------------------- catalog and BOM
log('catálogo comercial e listas de materiais');
const familyOf = (it) => it.category;
const productRows = await all('sales', 'products_list', { limit: 200 });
const productIds = new Set(productRows.map((r) => r.id));
for (const it of d.items) {
  if (productIds.has(id(`product:${it.sku}`))) continue;
  await cli.action('sales', 'save_product', {
    id: id(`product:${it.sku}`), code: it.sku, name: it.name, family: familyOf(it),
    make_policy: it.policy, inventory_item_id: itemId(it.sku), stocked: it.policy !== 'make',
    uom: it.uom, list_price_minor: it.price, lead_time_days: it.policy === 'make' ? 45 : 10,
    bom_revision: 1, status: 'active',
  });
}
for (const [machine, lines] of Object.entries(d.boms)) {
  const existingBom = await all('sales', 'product_bom_list', { product_id: id(`product:${machine}`) });
  const known = new Set(existingBom.map((b) => b.component_item_id));
  for (const [component, qtyPer, scrap] of lines) {
    if (known.has(itemId(component))) continue;
    await cli.action('sales', 'save_bom_line', {
      id: id(`bom:${machine}:${component}`), product_id: id(`product:${machine}`),
      component_item_id: itemId(component), qty_per: qtyPer, uom: d.itemBySku[component].uom,
      scrap_pct: scrap, revision: 1,
    });
  }
}

log('listas de preços');
for (const pl of d.priceLists) {
  await cli.action('sales', 'save_price_list', { id: id(`pricelist:${pl.key}`), name: pl.name, status: pl.status });
  const skus = pl.key === 'revenda'
    ? [...Object.keys(d.boms), ...d.items.filter((i) => i.policy === 'resell').map((i) => i.sku)]
    : Object.keys(d.boms);
  const existingPrices = await all('sales', 'price_list_items', { price_list_id: id(`pricelist:${pl.key}`) });
  const priced = new Set(existingPrices.map((r) => r.product_id));
  for (const sku of skus) {
    const item = d.itemBySku[sku];
    if (priced.has(id(`product:${sku}`))) continue;
    await cli.action('sales', 'save_price_list_item', {
      id: id(`pricelist-item:${pl.key}:${sku}`), price_list_id: id(`pricelist:${pl.key}`),
      product_id: id(`product:${sku}`),
      unit_price_minor: Math.round(item.price * (10000 - pl.discountBp) / 10000),
    });
  }
}

log('condições de pagamento');
const termIds = new Set((await all('sales', 'payment_terms_list')).map((r) => r.id));
for (const t of d.paymentTerms) {
  if (termIds.has(id(`term:${t.key}`))) continue;
  await cli.action('sales', 'save_payment_term', {
    id: id(`term:${t.key}`), name: t.name, installments: t.installments,
  });
}

// ---------------------------------------------------------------- accounts, contacts, addresses
log('empresas e contatos');
const accountIds = new Set((await all('sales', 'accounts_list', { limit: 200 })).map((r) => r.id));
for (const a of d.accounts) {
  if (accountIds.has(id(`account:${a.key}`))) continue;
  const n = d.accounts.indexOf(a) + 1;
  const cnpj = `${String(10 + n).padStart(2, '0')}.${String(345 + n).padStart(3, '0')}.678/0001-${String(10 + n).padStart(2, '0')}`;
  const pl = d.priceLists.find((p) => p.key === a.priceList);
  await cli.action('sales', 'save_account', {
    id: id(`account:${a.key}`), kind: 'company', legal_name: a.legal, trade_name: a.trade,
    tax_id_type: 'cnpj', tax_id: cnpj, segment: a.segment, status: a.status,
    payment_terms: d.paymentTerms.find((t) => t.key === a.terms)?.name, payment_term_id: id(`term:${a.terms}`),
    price_list_id: id(`pricelist:${pl.key}`),
  });
}
const contactIds = new Set((await all('sales', 'contacts_list', { limit: 200 })).map((r) => r.id));
const linkIds = new Set((await all('sales', 'account_contacts')).map((r) => r.id));
for (const c of d.contacts) {
  if (!contactIds.has(id(`contact:${c.key}`))) {
    await cli.action('sales', 'save_contact', {
    id: id(`contact:${c.key}`), full_name: c.fullName, email: c.email, phone: c.phone,
      job_title: c.jobTitle, instagram_handle: c.instagram || undefined, whatsapp: c.phone,
    });
  }
  if (!linkIds.has(id(`link:${c.key}`))) {
    await cli.action('sales', 'link_contact', {
      id: id(`link:${c.key}`), account_id: id(`account:${c.account}`), contact_id: id(`contact:${c.key}`),
      role: c.role, is_primary: c.primary,
    }, { idem: true });
  }
}
for (const a of d.accounts) {
  await cli.action('sales', 'save_address', {
    id: id(`address:${a.key}`), account_id: id(`account:${a.key}`), kind: 'shipping',
    line1: a.street, city: a.city, region: a.uf, postal_code: a.cep, country: 'BR', is_default: true,
  });
}

// Billing mirrors every sales account as a client.
log('clientes de faturamento');
const billingClients = new Set((await all('billing', 'clients_list')).map((r) => r.sales_account_id));
for (const a of d.accounts) {
  if (billingClients.has(id(`account:${a.key}`))) continue;
  await cli.action('billing', 'import_client_from_sales', { sales_account_id: id(`account:${a.key}`) }, { idem: true });
}

// ---------------------------------------------------------------- CRM
log('leads');
const existingLeads = byKey(await all('sales', 'leads_list', { limit: 500 }), (r) => r.company);
for (const l of d.leads) {
  await cli.action('sales', 'save_lead', {
    id: id(`lead:${l.key}`), company: l.company, contact_name: l.contact, contact_role: l.role,
    email: l.email, phone: l.phone, source: l.source, interest: l.interest,
    est_value_minor: l.value, score: l.score, next_step: l.next,
  }, { idem: true });
  const current = existingLeads.get(l.company);
  if ((current?.status ?? 'new') !== l.status) {
    await cli.action('sales', 'set_lead_status', { id: id(`lead:${l.key}`), status: l.status, next_step: l.next });
  }
}

log('oportunidades');
for (const o of d.opportunities) {
  await cli.action('sales', 'save_opportunity', {
    id: id(`opp:${o.key}`), title: o.title, account_id: id(`account:${o.account}`),
    contact_id: id(`contact:${o.account}-0`), stage: o.stage === 'lost' ? 'lead' : o.stage,
    value_minor: o.value, expected_close: day(o.close), probability: o.probability, source: o.source,
  });
  if (o.stage === 'lost') {
    await cli.action('sales', 'move_opportunity', { id: id(`opp:${o.key}`), stage: 'lost', lost_reason: o.lost });
  }
}

log('orçamentos');
const existingQuotes = byKey(await all('sales', 'quotes_list', { limit: 200 }), (r) => r.id);
for (const q of d.quotes) {
  const quoteId = id(`quote:${q.key}`);
  const exists = existingQuotes.has(quoteId);
  if (!exists) {
    await cli.action('sales', 'save_quote', {
      id: quoteId, account_id: id(`account:${q.account}`), contact_id: id(`contact:${q.account}-0`),
      opportunity_id: q.opportunity ? id(`opp:${q.opportunity}`) : undefined,
      valid_until: day(q.validDays), currency: 'BRL', notes: q.notes, client_ref: id(`quote-ref:${q.key}`),
      payment_term_id: q.term ? id(`term:${q.term}`) : undefined, quote_date: quoteDateOf(q),
    });
    let lineNo = 1;
    for (const [sku, qty, disc] of q.lines) {
      await cli.action('sales', 'save_quote_line', {
        id: id(`quote-line:${q.key}:${lineNo}`), quote_id: quoteId, line_no: lineNo,
        product_id: id(`product:${sku}`), description: d.itemBySku[sku].name, qty,
        unit_price_minor: d.itemBySku[sku].price, discount_bp: disc, uom: d.itemBySku[sku].uom,
      });
      lineNo++;
    }
  }
  if (exists) {
    // Repair quotes created before the business date existed; status is left untouched.
    await cli.action('sales', 'save_quote', {
      id: quoteId, account_id: id(`account:${q.account}`), quote_date: quoteDateOf(q),
    });
  }
  const current = exists ? existingQuotes.get(quoteId) : (await all('sales', 'quote_detail', { quote_id: quoteId }))[0];
  const status = current?.status;
  if (exists && status === 'draft') {
    const have = new Set((await all('sales', 'quote_lines_list', { quote_id: quoteId })).map((l) => l.line_no));
    for (let i = 0; i < q.lines.length; i++) {
      if (have.has(i + 1)) continue;
      const [sku, qty, disc] = q.lines[i];
      await cli.action('sales', 'save_quote_line', {
        id: id(`quote-line:${q.key}:${i + 1}`), quote_id: quoteId, line_no: i + 1,
        product_id: id(`product:${sku}`), description: d.itemBySku[sku].name, qty,
        unit_price_minor: d.itemBySku[sku].price, discount_bp: disc, uom: d.itemBySku[sku].uom,
      });
    }
  }
  if (q.status === 'sent' && status === 'draft') {
    await cli.action('sales', 'send_quote', { quote_id: quoteId, valid_until: day(q.validDays) });
  }
  if (q.status === 'accepted') {
    if (status === 'draft') await cli.action('sales', 'send_quote', { quote_id: quoteId });
    if ((await all('sales', 'quote_detail', { quote_id: quoteId }))[0]?.status === 'sent') {
      await cli.action('sales', 'accept_quote', { quote_id: quoteId, client_ref: id(`quote-order:${q.key}`) });
    }
  }
  if (q.status === 'declined') {
    const nowStatus = (await all('sales', 'quote_detail', { quote_id: quoteId }))[0]?.status;
    if (nowStatus === 'draft') await cli.action('sales', 'send_quote', { quote_id: quoteId });
    if (nowStatus === 'draft' || nowStatus === 'sent') await cli.action('sales', 'decline_quote', { quote_id: quoteId });
  }
}

// ---------------------------------------------------------------- campaigns and daily metrics
log('campanhas e métricas de canal');
let campaignRows = await all('marketing', 'campaigns_list', { limit: 500 });
let campaignByTitle = byKey(campaignRows, (r) => r.title);
// Campaign totals are the sum of its daily rows, so the campaign screen and the spend chart agree.
const metricDays = d.channelDays(today);
const sumFor = (key, field) => metricDays.filter((m) => m.campaign === key).reduce((t, m) => t + m[field], 0);
for (const c of d.campaigns) {
  const current = campaignByTitle.get(c.title);
  const fields = {
    progress: c.progress, spent_minor: sumFor(c.key, 'spend_minor') || c.spent, leads: sumFor(c.key, 'leads') || c.leads,
  };
  if (!current) {
    await cli.action('marketing', 'create_campaign', {
      title: c.title, stage: c.stage, due_date: day(c.due), amount_minor: c.amount,
      flag: c.amount >= 3000000 ? 'high' : 'normal', channel: c.channel,
      start_date: day(c.start), end_date: day(c.end), client_ref: id(`campaign:${c.key}`),
      ...fields,
    }, { idem: true });
  } else {
    // Repair campaigns created before spend/leads/progress were accepted by the action.
    await cli.action('marketing', 'update_campaign', {
      id: current.id, due_date: day(c.due), ...fields,
    });
  }
}
campaignRows = await all('marketing', 'campaigns_list', { limit: 500 });
campaignByTitle = byKey(campaignRows, (r) => r.title);
const campaignId = (key) => campaignByTitle.get(d.campaigns.find((c) => c.key === key)?.title)?.id;
const metrics = await all('marketing', 'channel_metrics_list', { from: day(-364), to: day(0), limit: 5000 });
const seenMetric = new Set(metrics.map((m) => `${m.day}|${m.channel}`));
const missing = d.channelDays(today).filter((m) => !seenMetric.has(`${day(m.day)}|${m.channel}`));
if (missing.length) {
  log(`gravando ${missing.length} linhas de métricas de canal`);
  await mapPool(missing, async (m) => {
    await cli.action('marketing', 'record_channel_metrics', {
      day: day(m.day), channel: m.channel, campaign_id: campaignId(m.campaign),
      spend_minor: m.spend_minor, impressions: m.impressions, clicks: m.clicks, leads: m.leads, orders: m.orders,
    });
  }, 4);
}

// ---------------------------------------------------------------- legal
log('contratos, processos e obrigações');
const contractRows = await all('legal', 'contracts_list', { limit: 500 });
let contractIdByTitle = new Map(contractRows.map((r) => [r.title, r.id]));
for (const c of d.contracts) {
  const fields = {
    stage: c.stage, due_date: day(c.due), amount_minor: c.amount, kind: c.kind,
    start_date: c.start == null ? undefined : day(c.start),
    end_date: c.end == null ? undefined : day(c.end), auto_renew: c.renew, notice_days: c.notice, risk: c.risk,
  };
  const existingId = contractIdByTitle.get(c.title);
  if (existingId) {
    // Repair contracts built by an older script (ended but vigente, reseller kind as service).
    await cli.action('legal', 'update_contract', { id: existingId, ...fields });
    continue;
  }
  await cli.action('legal', 'create_contract', {
    title: c.title, ...fields, counterparty: c.counterparty, client_ref: id(`contract:${c.key}`),
  }, { idem: true });
}
const matterRows = await all('legal', 'matters_list', {});
const matterNumber = new Set(matterRows.map((r) => r.number));
for (const m of d.matters) {
  if (matterNumber.has(m.number)) continue;
  await cli.action('legal', 'create_matter', {
    title: m.title, number: m.number, court: m.court, status: m.status,
    next_hearing: m.hearing == null ? undefined : day(m.hearing), exposure_minor: m.exposure,
  });
}
const mattersAfter = await all('legal', 'matters_list', {});
const obligationRows = await all('legal', 'obligations_due', { until: day(400) });
const obligationTitle = new Set(obligationRows.map((r) => r.title));
// Re-read after create_contract: the ids are server-generated and the obligations need them.
contractIdByTitle = new Map((await all('legal', 'contracts_list', { limit: 500 })).map((r) => [r.title, r.id]));
for (const o of d.obligations) {
  if (obligationTitle.has(o.title)) continue;
  const contract = o.contract ? d.contracts.find((c) => c.key === o.contract) : null;
  await cli.action('legal', 'add_obligation', {
    title: o.title, due_date: day(o.due),
    contract_id: contract ? contractIdByTitle.get(contract.title) : undefined,
    matter_id: o.matter ? mattersAfter.find((r) => r.number === o.matter)?.id : undefined,
  });
}

// ---------------------------------------------------------------- people
log('equipe, férias e candidatos');
const peopleRows = await all('people', 'people_list', { limit: 500 });
const peopleByName = byKey(peopleRows, (r) => r.full_name);
for (const p of d.staff) {
  if (peopleByName.has(p.name)) continue;
  await cli.action('people', 'create_person', {
    full_name: p.name, role: p.role, department: p.dept, status: p.status,
    hired_on: day(p.hired), email: p.email,
  });
}
const peopleAfter = byKey(await all('people', 'people_list', { limit: 500 }), (r) => r.full_name);
const timeOffRows = await all('people', 'time_off_list', {});
for (const t of d.timeOff) {
  const person = peopleAfter.get(t.person);
  if (!person) continue;
  let exists = timeOffRows.find((r) => r.person_id === person.id && r.kind === t.kind);
  if (!exists) {
    await cli.action('people', 'request_time_off', {
      person_id: person.id, kind: t.kind, start_date: day(t.start), end_date: day(t.end),
    });
    const rows = await all('people', 'time_off_list', {});
    exists = rows.find((r) => r.person_id === person.id && r.kind === t.kind);
  }
  if (exists && t.status !== 'requested' && exists.status === 'requested') {
    await cli.action('people', 'decide_time_off', { id: exists.id, status: t.status });
  }
}
const candidateRows = await all('people', 'candidates_list', { limit: 500 });
const candidateTitle = (c) => `${c.name} · ${c.job}`;
for (const c of d.candidates) {
  const cid = id(`candidate:${c.key}`);
  const title = candidateTitle(c);
  const existing = candidateRows.find((r) => r.title === title);
  if (!existing) {
    await cli.action('people', 'create_candidate', {
      title, subtitle: `Fonte: ${c.sourceLabel}`, stage: c.stage,
      due_date: day(c.due), amount_minor: c.salary * 100, flag: c.flag,
      tags: [c.sourceLabel], job_title: c.job, source: c.source, client_ref: cid,
    }, { idem: true });
    continue;
  }
  if (String(existing.due_date).slice(0, 10) !== day(c.due)) {
    await cli.action('people', 'update_candidate', { id: existing.id, due_date: day(c.due) });
  }
}

// ---------------------------------------------------------------- production stations
log('estações de produção');
const stations = await all('production', 'stations_status');
const stationByName = byKey(stations, (r) => r.name);
const stationDefs = [
  ['Corte de perfis', 'corte', 60, 0], ['Montagem elétrica', 'montagem', 45, 1],
  ['Montagem estrutural', 'montagem', 40, 2], ['Acabamento e fibra', 'acabamento', 30, 3],
  ['Inspeção final', 'qualidade', 25, 4], ['Embalagem', 'expedição', 50, 5],
];
for (const [name, kind, cap, pos] of stationDefs) {
  if (stationByName.has(name)) continue;
  await cli.action('production', 'save_station', {
    id: id(`station:${name}`), name, kind, capacity_per_hour: cap, position: pos, active: true,
  });
}
const stationRows = await all('production', 'stations_status');
const way = stationRows.find((s) => s.name === 'Montagem estrutural');
const insp = stationRows.find((s) => s.name === 'Inspeção final');

// ---------------------------------------------------------------- orders
log('pedidos de venda');
const orderNumberById = new Map();
const orderIdByN = new Map();
const orderLinesByN = new Map();
const shipTo = (o) => {
  const a = d.accounts.find((x) => x.key === o.account);
  return { line1: a?.street, city: a?.city, region: a?.uf, postal_code: a?.cep };
};
async function orderByQuote(quoteId) {
  return (await cli.queryAll('sales', 'orders_list', {})).find((x) => x.quote_id === quoteId);
}
for (const o of d.orders) {
  let oid;
  let lines;
  if (o.quote) {
    // Equipment orders past draft come from the accepted quote; accept_quote already
    // copied the quote lines, prices and discounts into the draft order.
    const quoteId = id(`quote:order-${o.n}`);
    let existing = await orderByQuote(quoteId);
    if (!existing) {
      await cli.action('sales', 'accept_quote', { quote_id: quoteId, client_ref: id(`quote-order:order-${o.n}`) });
      existing = await orderByQuote(quoteId);
    }
    if (!existing) throw new Error(`pedido do orçamento ${o.n} não encontrado`);
    oid = existing.id;
    // accept_quote leaves the promised date and delivery address open; set them before confirming.
    await cli.action('sales', 'save_order', {
      id: oid, account_id: id(`account:${o.account}`), quote_id: quoteId,
      promised_date: day(o.promised), payment_term_id: id(`term:${o.term}`), notes: o.note,
      ship_to: shipTo(o), client_ref: id(`quote-order:order-${o.n}`),
    });
    lines = await all('sales', 'order_lines', { order_id: oid });
  } else {
    oid = id(`order:${o.n}`);
    const detail = (await all('sales', 'order_detail', { order_id: oid }))[0];
    if (!detail) {
      await cli.action('sales', 'save_order', {
        id: oid, account_id: id(`account:${o.account}`), promised_date: day(o.promised),
        payment_term_id: id(`term:${o.term}`), notes: o.note, ship_to: shipTo(o),
        client_ref: id(`order-ref:${o.n}`),
      });
    }
    const known = await all('sales', 'order_lines', { order_id: oid });
    const lineNos = new Set(known.map((l) => l.line_no));
    for (let i = 0; i < o.lines.length; i++) {
      if (lineNos.has(i + 1)) continue;
      const [sku, qty, disc] = o.lines[i];
      const it = d.itemBySku[sku];
      await cli.action('sales', 'save_order_line', {
        id: id(`order-line:${o.n}:${i + 1}`), order_id: oid, line_no: i + 1,
        product_id: id(`product:${sku}`), description: it.name, qty, uom: it.uom,
        unit_price_minor: it.price, discount_bp: disc, promised_date: day(o.promised),
        unit_cost_minor: lineCostOf(sku),
      });
    }
    lines = await all('sales', 'order_lines', { order_id: oid });
  }
  orderIdByN.set(o.n, oid);
  const fresh = (await all('sales', 'order_detail', { order_id: oid }))[0];
  orderNumberById.set(o.n, fresh.number);
  orderLinesByN.set(o.n, lines);
}

// Repair line costs on rows created by an older run (missing or stale; draft and cancelled lines included).
for (const o of d.orders) {
  const oid = orderIdByN.get(o.n);
  for (const l of orderLinesByN.get(o.n) ?? []) {
    const sku = skuByName.get(l.description);
    if (!sku || num(l.unit_cost_minor ?? -1) === lineCostOf(sku)) continue;
    await cli.action('sales', 'save_order_line', {
      id: l.id, order_id: oid, line_no: l.line_no, product_id: l.product_id,
      qty: num(l.qty), unit_price_minor: num(l.unit_price_minor), discount_bp: num(l.discount_bp),
      unit_cost_minor: lineCostOf(sku),
    });
  }
}

// Keep each live order inside check.mjs gross-margin bounds (cost snapshot vs line revenue).
function marginOf(lines) {
  let revenue = 0;
  let cost = 0;
  for (const l of lines) {
    if (l.cancelled) continue;
    revenue += num(l.line_total_minor);
    cost += num(l.unit_cost_minor) * num(l.qty);
  }
  return { revenue, cost, margin: revenue ? 1 - cost / revenue : 0 };
}
for (const o of d.orders) {
  if (['draft', 'cancelled'].includes(o.status)) continue;
  const oid = orderIdByN.get(o.n);
  let lines = await all('sales', 'order_lines', { order_id: oid });
  let { revenue, cost, margin } = marginOf(lines);
  if (margin >= 0.25 && margin <= 0.45) continue;
  const line = lines.filter((l) => !l.cancelled).sort((a, b) => num(b.line_total_minor) - num(a.line_total_minor))[0];
  if (!line) continue;
  const list = num(line.unit_price_minor); // list price; the discount applies on top
  let disc = num(line.discount_bp);
  const step = margin > 0.45 ? 100 : -100;
  for (let i = 0; i < 80; i++) {
    disc = Math.max(0, Math.min(8000, disc + step));
    const unit = Math.round(list * (10000 - disc) / 10000);
    const newRevenue = revenue - num(line.line_total_minor) + unit * num(line.qty);
    const newMargin = newRevenue > 0 ? 1 - cost / newRevenue : 0;
    if (newMargin >= 0.25 && newMargin <= 0.45) {
      await cli.action('sales', 'save_order_line', {
        id: line.id, order_id: oid, line_no: line.line_no, product_id: line.product_id,
        qty: num(line.qty), unit_price_minor: list, discount_bp: disc,
        unit_cost_minor: num(line.unit_cost_minor),
      });
      break;
    }
  }
}

// confirm / cancel
log('confirmando pedidos');
for (const o of d.orders) {
  const oid = orderIdByN.get(o.n);
  let detail = (await all('sales', 'order_detail', { order_id: oid }))[0];
  if (!detail) throw new Error(`pedido ${o.n} não encontrado`);
  if (o.status === 'cancelled') {
    if (detail.status === 'draft') await cli.action('sales', 'cancel_order', { order_id: oid });
    continue;
  }
  if (o.status === 'draft') continue;
  const tl = timelineOf(o);
  if (detail.status === 'draft') {
    await cli.action('sales', 'confirm_order', { order_id: oid, confirmed_at: at(tl.confirmed) });
    detail = (await all('sales', 'order_detail', { order_id: oid }))[0];
  }
  // Repair orders built by an older script (confirmed/shipped stamped at run time, delivery empty).
  const repair = { id: oid, account_id: id(`account:${o.account}`), confirmed_at: at(tl.confirmed) };
  if (['shipped', 'delivered', 'closed'].includes(o.status)) repair.shipped_at = at(tl.shipped);
  if (['delivered', 'closed'].includes(o.status)) repair.delivered_at = at(tl.delivered);
  if (o.status === 'closed') repair.paid_at = at(Math.min(o.promised + 3, -1));
  await cli.action('sales', 'save_order', repair);
}

// release gates
log('portões de pagamento');
for (const o of d.orders.filter((x) => x.gate)) {
  const oid = orderIdByN.get(o.n);
  const detail = (await all('sales', 'order_detail', { order_id: oid }))[0];
  const wantProd = o.gate.production;
  const wantShip = o.gate.shipping;
  if (detail.production_gate !== wantProd || detail.shipping_gate !== wantShip || detail.production_gate_pct) {
    await cli.action('sales', 'set_order_gate', {
      order_id: oid, production_gate: wantProd, shipping_gate: wantShip,
      production_gate_pct: wantProd === 'percent' ? 50 : 0,
    });
  }
}

// payments (before production, so a released gate lets the work order start)
log('parcelas recebidas');
await sleep(1500);
for (const o of d.orders.filter((x) => x.pay !== 'none')) {
  const number = orderNumberById.get(o.n);
  const invoices = await all('billing', 'invoices_list', { q: number, limit: 200 });
  const inv = invoices.find((i) => i.sales_order_id === orderIdByN.get(o.n));
  if (!inv) {
    await waitFor(`fatura do pedido ${number}`, async () => (await all('billing', 'invoices_list', { q: number, limit: 200 })).find((i) => i.sales_order_id === orderIdByN.get(o.n)), Boolean);
  }
  const invoice = (await all('billing', 'invoices_list', { q: number, limit: 200 })).find((i) => i.sales_order_id === orderIdByN.get(o.n));
  const installments = await all('billing', 'installments_list', { invoice_id: invoice.id });
  const count = o.pay === 'first' ? 1 : o.pay === 'all' ? installments.length : 2;
  const tl = timelineOf(o);
  for (const ins of installments.slice(0, count)) {
    if (ins.status === 'paid') continue;
    const due = offsetOf(String(ins.due_date).slice(0, 10));
    const paidOff = Math.max(tl.confirmed, Math.min(due < 0 ? due - 1 : o.promised + 3, -1));
    const method = ['pix', 'transfer', 'boleto'][(o.n + ins.seq) % 3];
    await cli.action('billing', 'record_payment', {
      invoice_id: invoice.id, installment_id: ins.id, amount_minor: num(ins.amount_minor),
      method, paid_at: at(paidOff), client_ref: id(`payment:${o.n}:${ins.seq}`),
      ...(method === 'pix' ? { pix_e2e: `E${String(o.n).padStart(3, '0')}${ins.seq}`.padEnd(32, '0') } : {}),
      ...(method === 'boleto' ? { boleto_nosso_numero: `${String(o.n).padStart(5, '0')}${ins.seq}`.padEnd(11, '7') } : {}),
    }, { idem: true });
  }
}
await sleep(2000);

// Repair invoice business dates on rows built by an older run (issued at run time, paid date today).
for (const o of d.orders) {
  if (['draft', 'cancelled'].includes(o.status)) continue;
  const number = orderNumberById.get(o.n);
  const oid = orderIdByN.get(o.n);
  const invoice = (await all('billing', 'invoices_list', { q: number, limit: 200 })).find((i) => i.sales_order_id === oid);
  if (!invoice) continue;
  const patch = { invoice_id: invoice.id, issued_at: at(timelineOf(o).confirmed) };
  if (o.pay === 'all') patch.paid_at = at(Math.min(o.promised + 3, -1));
  await cli.action('billing', 'set_invoice_dates', patch);
}

// Repair installment due dates on idempotent invoices (created on an earlier run with stale schedule dates).
for (const o of d.orders) {
  if (['draft', 'cancelled'].includes(o.status)) continue;
  const number = orderNumberById.get(o.n);
  const oid = orderIdByN.get(o.n);
  const invoice = (await all('billing', 'invoices_list', { q: number, limit: 200 })).find((i) => i.sales_order_id === oid);
  if (!invoice) continue;
  const installments = await all('billing', 'installments_list', { invoice_id: invoice.id });
  const bySeq = new Map(installments.map((ins) => [ins.seq, ins]));
  for (const exp of d.expectedInstallmentDues(o, day)) {
    const ins = bySeq.get(exp.seq);
    if (!ins || ins.status === 'paid' || !['open', 'overdue'].includes(ins.status)) continue;
    const cur = String(ins.due_date).slice(0, 10);
    if (cur === exp.due_date) continue;
    await cli.action('billing', 'set_installment_due', { invoice_id: invoice.id, seq: exp.seq, due_date: exp.due_date });
  }
}

// work orders requested by Sales
log('ordens de produção');
let workOrders = await cli.queryAll('production', 'work_orders_list', {});
for (const o of d.orders.filter((x) => !['draft', 'cancelled'].includes(x.status))) {
  const oid = orderIdByN.get(o.n);
  const number = orderNumberById.get(o.n);
  const makeLines = (orderLinesByN.get(o.n) ?? []).filter((l) => d.itemBySku[Object.keys(d.itemBySku).find((sku) => d.itemBySku[sku].name === l.description)]?.policy === 'make');
  const missing = makeLines.some((l) => !workOrders.some((w) => w.sales_order_ref === number && w.sales_order_line_id === l.id));
  if (!missing) continue;
  try {
    await cli.action('sales', 'create_work_orders', { order_id: oid }, { idem: true });
  } catch (e) {
    if (!/nada a criar|nothing|sem linhas|NO_LINES|não há/i.test(String(e.message))) throw e;
  }
}
workOrders = await cli.queryAll('production', 'work_orders_list', {});
// Repair work orders built by an older script (planned start after planned end, run-time actual dates).
const orderByNumber = new Map(d.orders.map((o) => [orderNumberById.get(o.n), o]));
for (const wo of workOrders) {
  const o = orderByNumber.get(wo.sales_order_ref);
  if (!o) continue;
  const tl = timelineOf(o);
  const patch = { id: wo.id, planned_start: day(tl.prodStart), planned_end: day(o.promised) };
  if (['producao', 'inspecao', 'concluida'].includes(wo.stage)) patch.actual_start = day(tl.prodStart);
  if (wo.stage === 'concluida') patch.actual_end = day(tl.prodEnd);
  await cli.action('production', 'update_work_order', patch);
}
const woFor = (number) => workOrders.filter((w) => w.sales_order_ref === number);

// work order progression
log('apontamentos e conclusão de ordens');
for (const o of d.orders) {
  if (['draft', 'cancelled'].includes(o.status)) continue;
  const number = orderNumberById.get(o.n);
  const target = o.prod ?? 'none';
  if (target === 'none' && !['shipped', 'delivered', 'closed'].includes(o.status)) continue;
  const expectedDone = ['shipped', 'delivered', 'closed'].includes(o.status) || target === 'done';
  if (!orderNumberById.has(o.n)) continue;
  const lines = orderLinesByN.get(o.n) ?? [];
  const tl = timelineOf(o);
  for (const wo of woFor(number)) {
    const makeLine = lines.find((l) => l.id === wo.sales_order_line_id);
    if (!makeLine) continue;
    const lineQty = num(makeLine.qty);
    const lineSku = skuByName.get(makeLine.description);
    const product = lineSku ? d.itemBySku[lineSku] : null;
    if (expectedDone) {
      if (wo.stage === 'concluida') continue;
      if (wo.stage === 'planejada') { await cli.action('production', 'release_work_order', { id: wo.id }); wo.stage = 'separacao'; }
      if (wo.stage === 'separacao') { await cli.action('production', 'start_work_order', { id: wo.id }); wo.stage = 'producao'; }
      const bom = (lineSku && d.boms[lineSku]) || [];
      for (const [component, qtyPer, scrap] of bom) {
        // The same scrap allowance Sales reserved in order_line_requirements, so no component reservation is left behind.
        await cli.action('inventory', 'post_movement', {
          kind: 'assembly_consume', item_id: itemId(component), from_location_id: loc('factory'),
          qty: Math.round(lineQty * qtyPer * (1 + (scrap ?? 0) / 100) * 10000) / 10000,
          sales_order_line_id: makeLine.id,
          client_ref: id(`consume:${o.n}:${makeLine.line_no}:${component}`),
        }, { idem: true });
      }
      if (product) {
        // Records the output under the order's id, which complete_work_order looks for. The id must stay a whole
        // argument: a recorded plan cannot replace one inside a longer text. Components go above because this
        // action refuses stock reserved for the same sales line.
        await cli.action('inventory', 'post_work_order_stock_v1', {
          ref: wo.id, sales_order_line_id: makeLine.id, lines: [{ sku: product.sku, kind: 'output', qty: lineQty }],
        });
      }
      await cli.action('production', 'report_output', { id: wo.id, produced_qty: lineQty, scrap_qty: 0, progress: 100 });
      await cli.action('production', 'log_time', {
        work_order_id: wo.id, resource_key: 'assembly', hours: 4 + (o.n % 4),
        work_date: day(tl.prodEnd - 1), client_ref: id(`time:${o.n}:${wo.id}:1`),
      }, { idem: true });
      await cli.action('production', 'log_time', {
        work_order_id: wo.id, resource_key: 'qc', hours: 1,
        work_date: day(tl.prodEnd), client_ref: id(`time:${o.n}:${wo.id}:2`),
      }, { idem: true });
      if (wo.stage === 'producao') await cli.action('production', 'send_to_qc', { id: wo.id });
      const cost = (await all('production', 'work_order_cost', { work_order_id: wo.id }))[0];
      if (cost && cost.stage !== 'concluida') {
        await cli.action('production', 'complete_work_order', { id: wo.id, materials_cost_minor: num(cost.materials_minor) });
      }
    } else if (target === 'started') {
      if (wo.stage === 'producao' && num(wo.produced_qty) > 0 && num(wo.produced_qty) + num(wo.scrap_qty) <= lineQty) continue;
      if (wo.stage === 'planejada') { await cli.action('production', 'release_work_order', { id: wo.id }); wo.stage = 'separacao'; }
      if (wo.stage === 'separacao') { await cli.action('production', 'start_work_order', { id: wo.id }); wo.stage = 'producao'; }
      if (num(wo.produced_qty) === 0) {
        await cli.action('production', 'report_output', { id: wo.id, produced_qty: Math.max(1, Math.floor(lineQty / 2)), scrap_qty: lineQty > 1 ? 1 : 0, progress: 50 });
      } else if (num(wo.produced_qty) + num(wo.scrap_qty) > lineQty || (lineQty <= 1 && num(wo.scrap_qty) > 0)) {
        const produced = Math.min(lineQty, Math.max(1, Math.floor(lineQty / 2)));
        await cli.action('production', 'report_output', {
          id: wo.id, produced_qty: produced, scrap_qty: lineQty > 1 && produced < lineQty ? 1 : 0,
          progress: num(wo.progress) || 50,
        });
      }
      await cli.action('production', 'log_time', {
        work_order_id: wo.id, resource_key: 'assembly', hours: 3,
        work_date: day(tl.prodStart), client_ref: id(`time:${o.n}:${wo.id}:1`),
      }, { idem: true });
    } else if (target === 'released') {
      if (wo.stage === 'planejada') await cli.action('production', 'release_work_order', { id: wo.id });
    }
  }
}
workOrders = await cli.queryAll('production', 'work_orders_list', {});
for (const wo of workOrders) {
  const o = orderByNumber.get(wo.sales_order_ref);
  if (!o || ['planejada', 'cancelada'].includes(wo.stage)) continue;
  const tl = timelineOf(o);
  const patch = {
    id: wo.id, planned_start: day(tl.prodStart), planned_end: day(o.promised),
    released_at: at(tl.prodStart - 2),
  };
  if (['producao', 'inspecao', 'concluida'].includes(wo.stage)) patch.actual_start = day(tl.prodStart);
  if (['inspecao', 'concluida'].includes(wo.stage)) patch.qc_at = at(tl.prodEnd);
  if (wo.stage === 'concluida') patch.actual_end = day(tl.prodEnd);
  await cli.action('production', 'update_work_order', patch);
}
await cli.action('production', 'backfill_materials_cost', {});
if (way) await cli.action('production', 'set_station_status', { id: way.id, status: 'running', status_note: 'Montagem das cabines do lote de agosto' });
if (insp) await cli.action('production', 'set_station_status', { id: insp.id, status: 'setup', status_note: 'Preparando bancada de teste elétrico' });

// shipments
log('remessas');
const carriers = await all('shipping', 'carriers_list');
const shipmentByRef = new Map((await cli.queryAll('shipping', 'shipments_list', {})).map((s) => [s.sales_order_ref, s]));
const carrierFor = (n) => {
  const own = carriers.find((c) => c.mode === 'own_fleet');
  const road = carriers.find((c) => c.mode === 'road');
  const parcel = carriers.find((c) => c.mode === 'parcel');
  if (n % 3 === 0) return own;
  if (n % 3 === 1) return road;
  return parcel;
};
for (const o of d.orders.filter((x) => x.ship && x.ship !== 'none')) {
  const number = orderNumberById.get(o.n);
  const oid = orderIdByN.get(o.n);
  let shipment = shipmentByRef.get(number);
  const account = d.accounts.find((a) => a.key === o.account);
  const lines = orderLinesByN.get(o.n) ?? [];
  const shipLine = o.shipLine ? lines.find((l) => l.description === d.itemBySku[o.shipLine].name) : null;
  if (!shipment) {
    await cli.action('shipping', 'create_shipment', {
      title: `${number} · ${account.trade}`, subtitle: o.note, stage: o.ship === 'prep' ? 'coleta' : 'separar',
      due_date: day(o.shipDue ?? o.promised), sales_order_ref: number, customer: account.trade,
      amount_minor: lines.reduce((sum, l) => sum + num(l.line_total_minor), 0),
      carrier_id: carrierFor(o.n)?.id, dock: `Doca ${1 + (o.n % 3)}`,
      weight_g: o.lines.reduce((sum, [sku, qty]) => sum + (d.boms[sku] ? 180000 : 4000) * qty, 0),
      volumes: o.lines.reduce((sum, [, qty]) => sum + qty, 0), destination_city: account.city,
      destination_uf: account.uf, client_ref: id(`shipment:${o.n}`),
    }, { idem: true });
    shipment = (await cli.queryAll('shipping', 'shipments_list', {})).find((s) => s.sales_order_ref === number);
    if (shipment) shipmentByRef.set(number, shipment);
  }
  if (!shipment) throw new Error(`remessa do pedido ${number} não encontrada`);
  const tl = timelineOf(o);
  const physical = lines.filter((l) => d.itemBySku[skuByName.get(l.description)]?.category !== 'Serviços');
  // Partial shipments carry the accessory only and stay in preparation until the cabin is ready.
  const toShip = o.ship === 'partial' ? [shipLine].filter(Boolean) : physical;
  const keep = new Set(toShip.map((l) => l.id));
  for (const l of lines) {
    if (keep.has(l.id)) continue;
    // Drop lines an older run put on the shipment (service or a partial shipment's other items).
    await cli.action('shipping', 'delete_shipment_line', { id: id(`ship-line:${o.n}:${l.line_no}`) });
  }
  for (const l of toShip) {
    if (!l) continue;
    const [sku] = o.lines.find(([s]) => d.itemBySku[s].name === l.description) ?? [];
    await cli.action('shipping', 'save_shipment_line', {
      id: id(`ship-line:${o.n}:${l.line_no}`), shipment_id: shipment.id, sales_order_line_id: l.id,
      qty: num(l.qty), weight_g: (d.boms[sku] ? 180000 : 4000) * num(l.qty), amount_minor: num(l.line_total_minor),
    }, { idem: true });
  }
  if (o.ship === 'prep' || o.ship === 'partial') {
    const wantedStage = o.ship === 'prep' ? 'coleta' : 'separar';
    if (shipment.stage !== wantedStage && shipment.stage !== 'cancelada') {
      await cli.action('shipping', 'move_shipment', { id: shipment.id, stage: wantedStage });
    }
    await cli.action('shipping', 'update_shipment', { id: shipment.id, shipped_at: null, delivered_at: null });
    if (o.status === 'in_fulfillment') {
      const current = (await all('sales', 'order_detail', { order_id: oid }))[0];
      if (current?.status === 'confirmed') await cli.action('sales', 'start_fulfillment_v1', { order_id: oid });
    }
    continue;
  }
  await cli.action('shipping', 'update_shipment', {
    id: shipment.id, shipped_at: at(tl.shipped),
    delivered_at: ['delivered', 'closed'].includes(o.status) && o.ship === 'delivered' ? at(tl.delivered) : null,
  });
  if (!['transito', 'entregue'].includes(shipment.stage)) {
    await cli.action('shipping', 'dispatch_shipment', {
      id: shipment.id, tracking_code: `HF${String(o.n).padStart(4, '0')}${String(9000 + o.n)}`,
      shipped_at: at(tl.shipped),
    });
    await sleep(700);
  }
  // A service line is not shipped, so the shipment does not cover it: move the order by hand when due.
  const afterDispatch = (await all('sales', 'order_detail', { order_id: oid }))[0];
  if (['shipped', 'delivered', 'closed'].includes(o.status) && ['confirmed', 'in_fulfillment'].includes(afterDispatch?.status)) {
    await cli.action('sales', 'mark_shipped_v1', { order_id: oid });
  }
  if (['delivered', 'closed'].includes(o.status) && o.ship === 'delivered') {
    for (const l of lines) {
      const delivered = num(l.delivered_qty);
      if (delivered >= num(l.qty)) continue;
      await cli.action('sales', 'mark_line_delivered_v1', {
        order_line_id: l.id, qty: num(l.qty) - delivered, delivered_on: day(tl.delivered),
        source_key: `demo-dlv-${o.n}-${l.id}`, received_by: `${account.trade} · recebimento`,
      }, { idem: true });
    }
    await waitFor(`entrega do pedido ${number}`, async () => (await all('sales', 'order_detail', { order_id: oid }))[0]?.status, (s) => s === 'delivered' || s === 'closed');
    const sh = shipmentByRef.get(number) ?? (await cli.queryAll('shipping', 'shipments_list', {})).find((s) => s.sales_order_ref === number);
    if (sh && sh.stage !== 'entregue') await cli.action('shipping', 'move_shipment', { id: sh.id, stage: 'entregue' });
  }
}
await sleep(2000);

// close delivered orders that are fully paid
log('encerrando pedidos pagos');
for (const o of d.orders.filter((x) => ['closed', 'delivered'].includes(x.status))) {
  const oid = orderIdByN.get(o.n);
  const detail = (await all('sales', 'order_detail', { order_id: oid }))[0];
  if (detail?.status !== 'delivered') continue;
  // A delivered order is closed once its invoice is fully paid (installments can settle it before the script's status says so).
  const paid = o.status === 'closed' || (await all('billing', 'invoices_list', { q: orderNumberById.get(o.n), limit: 200 })).some((i) => i.sales_order_id === oid && i.status === 'paid');
  if (!paid) continue;
  await cli.action('sales', 'close_order_v1', { order_id: oid });
  await cli.action('sales', 'save_order', { id: oid, account_id: id(`account:${o.account}`), paid_at: at(Math.min(o.promised + 3, -1)) });
}

// ---------------------------------------------------------------- purchasing drafts
log('minutas de compra');
await cli.action('inventory', 'generate_purchase_drafts', {
  scope: 'low_stock', client_ref: id('run:low-stock'),
}, { idem: true });
let drafts = await all('inventory', 'drafts_list', { status: 'all' });
// Pick the oldest draft of a supplier (stable by number). Alert-driven drafts can appear on
// later runs; always taking the newest would approve and receive a brand-new draft each run.
function draftFor(name) {
  return drafts.filter((d) => d.supplier === name).sort((a, b) => a.number.localeCompare(b.number))[0];
}
async function draftLines(draft) {
  return all('inventory', 'draft_lines', { draft_id: draft.id });
}
async function approveDraft(name, expectedOn) {
  drafts = await all('inventory', 'drafts_list', { status: 'all' });
  const draft = draftFor(name);
  if (!draft || draft.status === 'cancelled' || draft.status === 'received') return;
  if (draft.status === 'draft') {
    await cli.action('inventory', 'approve_purchase_draft', { draft_id: draft.id });
    draft.status = 'approved';
  }
  if (draft.expected_on !== expectedOn) {
    await cli.action('inventory', 'set_purchase_expected_on', { draft_id: draft.id, expected_on: expectedOn });
    draft.expected_on = expectedOn;
  }
}
async function receiveDraft(name, fraction) {
  drafts = await all('inventory', 'drafts_list', { status: 'all' });
  const draft = draftFor(name);
  if (!draft) return;
  const current = drafts.find((x) => x.id === draft.id);
  // A resumed run may find a draft half received; the absolute target below finishes it without over-receiving.
  if (!current || !['approved', 'sent', 'partially_received'].includes(current.status)) return;
  // Inventory only receives drafts already ordered; this marks the order without e-mailing the supplier.
  if (current.status === 'approved') await cli.action('inventory', 'mark_purchase_draft_ordered', { draft_id: current.id });
  const lines = await draftLines(current);
  for (const l of lines) {
    // Absolute target, so a resumed run never receives the rest of a half-received line.
    const target = fraction >= 1 ? num(l.qty) : Math.max(1, Math.floor(num(l.qty) * fraction));
    const qty = target - num(l.received_qty);
    if (qty <= 0) continue;
    await cli.action('inventory', 'receive_draft_line', {
      line_id: l.id, item_id: l.item_id, qty, location_id: loc('factory'),
    }, { idem: true });
  }
}
await approveDraft('Luvent Lâmpadas Especiais Ltda', day(-6));
await approveDraft('Reativa Balastros Industriais Ltda', day(2));
await approveDraft('Composul Compósitos Ltda', day(10));
await approveDraft('Circuito Componentes Ltda', day(5));
await receiveDraft('Composul Compósitos Ltda', 0.5);
await receiveDraft('Circuito Componentes Ltda', 1);
{
  drafts = await all('inventory', 'drafts_list', { status: 'all' });
  const caixa = draftFor('Embala Sul Embalagens Ltda');
  if (caixa?.status === 'draft') await cli.action('inventory', 'cancel_purchase_draft', { draft_id: caixa.id });
}

// ---------------------------------------------------------------- supplier bills
log('contas a pagar');
await cli.action('billing', 'set_bill_approval_threshold', { amount_minor: 500000 });
const bills = await all('billing', 'bills_list', { limit: 1000 });
const billById = byKey(bills, (r) => r.id);
for (const b of d.bills) {
  const current = billById.get(id(`bill:${b.key}`));
  if (!current) {
    try {
      await cli.action('billing', 'save_bill', {
        id: id(`bill:${b.key}`), supplier: b.supplier, document: b.document, category: b.category,
        due_date: day(b.due), amount_minor: b.amount, issued_on: day(b.issued), notes: `Conta demo ${b.document}`,
      });
    } catch (e) {
      // bills_list hides bills paid over 90 days ago, so a rerun cannot see them; they are already settled.
      if (!/já paga/.test(String(e.message))) throw e;
      continue;
    }
  }
  let row = (await all('billing', 'bills_list', { limit: 1000 })).find((r) => r.supplier === b.supplier && r.document === b.document);
  if (!row) continue;
  if ((b.pay || b.approval === 'approve') && row.status === 'open' && row.approval === 'pending') {
    await cli.action('billing', 'approve_bill', { id: row.id });
    row = (await all('billing', 'bills_list', { limit: 1000 })).find((r) => r.id === row.id);
  }
  if (b.pay && row.status === 'open') {
    await cli.action('billing', 'pay_bill', { id: row.id, paid_on: day(b.paid) });
  }
}

// ---------------------------------------------------------------- commercial activities
log('atividades comerciais');
let activityRows = await all('sales', 'activities_list');
for (const a of d.activities) {
  let created = activityRows.find((r) => r.subject === a.subject);
  if (!created) {
    await cli.action('sales', 'log_activity', {
      account_id: id(`account:${a.account}`), contact_id: id(`contact:${a.account}-${a.contact}`),
      kind: a.kind, subject: a.subject, notes: a.notes, due_at: `${day(a.due)}T12:00:00Z`,
    });
    activityRows = await all('sales', 'activities_list');
    created = activityRows.find((r) => r.subject === a.subject);
  }
  if (a.done != null && created && !created.done_at) {
    await cli.action('sales', 'set_activity_done', { id: created.id, done_at: `${day(a.done)}T15:00:00Z` });
  }
}

// ---------------------------------------------------------------- inbox
// ---------------------------------------------------------------- Command Center thresholds
// A busy company always has an overdue item or two per area; the default limit of one would paint every area critical.
log('Command Center: limites de saúde');
const limits = { billing: [5, 5], shipping: [5, 5], inventory: [3, 5], production: [3, 4] }; // [warn, crit] items; else 3/3
for (const r of (await cli.query('command-center', 'rules')).filter((x) => x.scope === 'central' && x.subsystem)) {
  const [warn, crit] = limits[r.subsystem] ?? [3, 3];
  if (num(r.warn) !== warn || num(r.crit) !== crit) await cli.action('command-center', 'save_rule', { id: r.id, warn, crit });
}

log('Inbox: canal e conversas');
{
  const channelId = id('inbox:channel');
  const channels = await all('inbox', 'channels_list');
  if (!channels.some((c) => c.id === channelId)) {
    await cli.action('inbox', 'save_channel', {
      id: channelId, kind: 'instagram', name: 'Instagram · @helioforma', external_account_id: d.inboxAccountId,
      secret_name: 'meta_broker', status: 'active',
    });
  }
  const sla = (await all('inbox', 'get_settings'))[0] ?? {};
  // save_settings writes every field, so pass the current ones back; the app secret stays empty (unsigned intake).
  const settings = (enabled) => ({
    first_response_sla_min: num(sla.first_response_sla_min) || 240, warning_at_pct: num(sla.warning_at_pct) || 75,
    business_hours: sla.business_hours ?? 'Seg–Sex 8h–18h', notify_group: sla.notify_group ?? '', auto_assign: sla.auto_assign ?? 'none',
    meta_webhook_enabled: enabled, meta_verify_token: '', meta_app_secret: '', meta_webhook_channel_id: channelId,
  });
  const queue = async () => [...await all('inbox', 'conversations_queue', {}), ...await all('inbox', 'conversations_queue', { closed: true })];
  // Unsigned intake stays on only while the demo posts its messages.
  await cli.action('inbox', 'save_settings', settings(true));
  try {
    for (const t of d.inboxThreads) {
      const events = t.in.map(([hours, text], i) => ({
        sender: { id: t.handle }, timestamp: Date.now() - Math.round(hours * 3600000),
        message: { mid: `helioforma-${t.key}-${i}`, text },
      }));
      await cli.action('inbox', 'meta_webhook_intake', { channel_id: channelId, payload: { entry: [{ messaging: events }] }, signature: '' });
    }
  } finally {
    await cli.action('inbox', 'save_settings', settings(false));
  }
  const conversations = await queue();
  const byHandle = new Map(conversations.map((c) => [c.participant_name, c]));
  for (const t of d.inboxThreads) {
    const conv = byHandle.get(t.handle);
    if (!conv) throw new Error(`conversa ${t.handle} não encontrada no Inbox`);
    if (t.account) {
      const acc = t.account;
      if (!conv.sales_account_id) {
        await cli.action('inbox', 'link_sales_contact', { conversation_id: conv.id, sales_contact_id: id(`contact:${acc}-0`), sales_account_id: id(`account:${acc}`) });
      }
      if (t.opp && !conv.sales_opportunity_id) {
        await cli.action('inbox', 'link_sales_opportunity', { conversation_id: conv.id, sales_opportunity_id: id(`opp:${t.opp}`) });
      }
    }
    const messages = await all('inbox', 'messages_list', { conversation_id: conv.id });
    if (t.reply && !messages.some((m) => m.direction === 'outbound')) {
      const ref = id(`inbox:reply:${t.key}`);
      try {
        await cli.action('inbox', 'send_reply', { conversation_id: conv.id, body: t.reply, client_ref: ref });
        await cli.action('inbox', 'mark_reply_status', { client_ref: ref, status: 'sent' });
      } catch (e) {
        // A run resumed more than a day later finds the 24 h reply window closed; the thread stays unanswered.
        if (!/WINDOW_CLOSED/.test(String(e.message))) throw e;
      }
    }
    if (t.note && !messages.some((m) => m.direction === 'note')) {
      await cli.action('inbox', 'add_internal_note', { conversation_id: conv.id, body: t.note, client_ref: id(`inbox:note:${t.key}`) });
    }
    if (t.close && conv.status !== 'closed') await cli.action('inbox', 'close_conversation', { conversation_id: conv.id });
    if (t.snooze && conv.status !== 'snoozed') {
      await cli.action('inbox', 'snooze_conversation', { conversation_id: conv.id, snoozed_until: new Date(Date.now() + t.snooze * 3600000).toISOString() });
    }
  }
}

if (recorder) {
  recorder.writeFile(recordPath);
  log(`plano gravado (${recorder.steps.length} passos) → ${recordPath}`);
}
log('pronto');
