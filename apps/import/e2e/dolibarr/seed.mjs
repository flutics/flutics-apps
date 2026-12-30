#!/usr/bin/env node
/**
 * Seed Dolibarr via REST API (fictional data only).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dolibarrClient } from './lib/dolibarr-api.mjs';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const RUN = process.env.DOLI_SEED_RUN ?? String(Date.now()).slice(-6);
const apiKey = process.env.DOLI_API_KEY ?? fs.readFileSync(path.join(__dir, '.dolibarr-api-key'), 'utf8').trim();
const base = process.env.DOLI_URL ?? 'http://127.0.0.1';
const db = process.env.DOLI_DB_NAME ?? 'dolidb';
const api = dolibarrClient(base, apiKey);

const manifest = {
  version: null,
  run: RUN,
  customers: 0,
  suppliers: 0,
  contacts: 0,
  products: 0,
  warehouses: [],
  bankAccountId: null,
  quotes: 0,
  orders: 0,
  ordersFromQuotes: 0,
  invoices: 0,
  creditNotes: 0,
  payments: 0,
  supplierOrders: 0,
  supplierInvoices: 0,
  supplierPayments: 0,
  ids: { customers: [], suppliers: [], products: [], quotes: [], orders: [], invoices: [], supplierInvoices: [] },
  samples: {},
};

const pad = (n, i) => String(i).padStart(n, '0');
const now = () => Math.floor(Date.now() / 1000);

function ensureBankAccount() {
  execFileSync(
    'sudo',
    [
      'mariadb',
      db,
      '-e',
      `INSERT INTO llx_bank_account (ref,label,entity,fk_pays,courant,clos,rappro,currency_code,account_number)
       SELECT 'E2E${RUN}BNK','Treasury E2E ${RUN}',1,1,1,0,0,'EUR','${RUN}0001' FROM DUAL
       WHERE NOT EXISTS (SELECT 1 FROM llx_bank_account WHERE ref='E2E${RUN}BNK');
       SELECT rowid FROM llx_bank_account WHERE ref='E2E${RUN}BNK';`,
    ],
    { encoding: 'utf8' },
  );
  const id = execFileSync('sudo', ['mariadb', db, '-N', '-e', `SELECT rowid FROM llx_bank_account WHERE ref='E2E${RUN}BNK'`], {
    encoding: 'utf8',
  }).trim();
  manifest.bankAccountId = Number(id);
  return manifest.bankAccountId;
}

async function payCustomerInvoice(invId, amount, { close = 'no' } = {}) {
  const bank = manifest.bankAccountId;
  const ts = now();
  if (amount == null) {
    await api.postForm(
      `/invoices/${invId}/payments?datepaye=${ts}&paymentid=6&closepaidinvoices=${close}&accountid=${bank}`,
    );
  } else {
    await api.post('/invoices/paymentsdistributed', {
      arrayofamounts: { [String(invId)]: { amount: String(amount), multicurrency_amount: '' } },
      datepaye: String(ts),
      paymentid: 6,
      closepaidinvoices: close,
      accountid: bank,
    });
  }
  manifest.payments += 1;
}

function linkCreditNoteToInvoice(cnId, sourceInvId) {
  execFileSync('sudo', [
    'mariadb',
    db,
    '-e',
    `UPDATE llx_facture SET fk_facture_source=${Number(sourceInvId)} WHERE rowid=${Number(cnId)}`,
  ]);
}

async function paySupplierInvoice(ffId, amount, { close = 'no' } = {}) {
  const bank = manifest.bankAccountId;
  const ts = now();
  let pathAndQs = `/supplierinvoices/${ffId}/payments?datepaye=${ts}&payment_mode_id=6&accountid=${bank}&closepaidinvoices=${close}`;
  if (amount != null) pathAndQs += `&amount=${encodeURIComponent(amount)}`;
  await api.postForm(pathAndQs);
  manifest.supplierPayments += 1;
}

async function status() {
  const s = await api.get('/status');
  manifest.version = s?.success?.dolibarr_version ?? null;
}

const customerNames = [
  ['Alder Light Co.', 'ALC', 'FR99887766554', '1 Rue des Écluses', 'Lyon', 'Électricité & éclairage'],
  ['Boreal Trades SA', 'BOR', 'FR11223344556', '12 Avenida Central', 'Paris', 'Importação geral'],
  ['Céleste Atelier', 'CEL', 'FR55443322110', 'Rua com "aspas" & ampersand', 'Marseille', ''],
  ['Delta Ômega Ltda', 'DEL', 'BR12345678000190', 'Av. Paulista, 1000', 'São Paulo', 'SP'],
  ['Élan Vert GmbH', 'ELV', 'DE123456789', 'Hauptstraße 9', 'Berlin', ''],
];
const supplierNames = [
  ['Nordic Parts AG', 'NPA', 'DE987654321'],
  ['Pacífico Componentes', 'PCO', 'BR98765432000111'],
  ['Québec Matériaux', 'QMA', 'CA123456789RT0001'],
];

function lineForProduct(prod, i, qty = 2) {
  return { fk_product: prod.id, qty: qty + (i % 3), subprice: 100 + i * 1.5 };
}

async function seedThirdParties() {
  for (let i = 0; i < 18; i++) {
    const [name, code, , addr, city, note] = customerNames[i % customerNames.length];
    const id = await api.post('/thirdparties', {
      name: `${name} ${pad(3, i + 1)}`,
      name_alias: `Conta fictícia ${pad(3, i + 1)}`,
      client: 1,
      code_client: `E2E${RUN}-${code}-${pad(3, i + 1)}`,
      tva_intra: `E2E${RUN}${pad(8, 10000000 + i)}`,
      address: addr,
      zip: pad(5, 10000 + i),
      town: city,
      email: `ops.${code.toLowerCase()}.${i}@alder-light.example`,
      phone: `+331${pad(8, 10000000 + i)}`,
    });
    manifest.customers += 1;
    manifest.ids.customers.push({ id, code: `E2E${RUN}-${code}-${pad(3, i + 1)}` });
  }
  for (let i = 0; i < 12; i++) {
    const [name, code, vat] = supplierNames[i % supplierNames.length];
    const id = await api.post('/thirdparties', {
      name: `${name} ${pad(2, i + 1)}`,
      fournisseur: 1,
      code_fournisseur: `E2E${RUN}-F-${code}-${pad(2, i + 1)}`,
      tva_intra: `E2E${RUN}F${pad(4, i + 1)}`,
      email: `supply.${code.toLowerCase()}.${i}@vendor-fict.example`,
      client: 0,
    });
    manifest.suppliers += 1;
    manifest.ids.suppliers.push({ id });
  }
}

async function seedContacts() {
  for (let i = 0; i < 40; i++) {
    const soc = manifest.ids.customers[i % manifest.ids.customers.length];
    await api.post('/contacts', {
      lastname: `Contato-${pad(3, i + 1)}`,
      firstname: i % 3 === 0 ? 'Ana' : 'João',
      socid: soc.id,
      poste: i % 2 ? 'Compras' : 'Financeiro — longo cargo com caracteres: ç ã',
      email: `contact.${i}@alder-light.example`,
      phone_pro: `+55119${pad(8, 80000000 + i)}`,
    });
    manifest.contacts += 1;
  }
}

async function seedProductsAndStock() {
  let wh1;
  let wh2;
  const existing = await api.get('/warehouses?limit=10');
  const whList = Array.isArray(existing) ? existing : [];
  wh1 = whList.find((w) => w.ref === 'WH-EAST')?.id ?? whList[0]?.id;
  wh2 = whList.find((w) => w.ref === 'WH-WEST')?.id ?? whList[1]?.id;
  if (!wh1) wh1 = await api.post('/warehouses', { label: 'WH-EAST', description: 'Armazém Leste' });
  if (!wh2) wh2 = await api.post('/warehouses', { label: 'WH-WEST', description: 'Armazém Oeste' });
  manifest.warehouses = [wh1, wh2];
  for (let i = 0; i < 50; i++) {
    const ref = `SKU-E2E${RUN}-${pad(4, i + 1)}`;
    const pid = await api.post('/products', {
      ref,
      label: `Produto fictício ${i + 1} — LED Ñ`,
      type: i % 5 === 0 ? 1 : 0,
      price: (10 + (i % 20)) + (i % 10) / 100,
      price_base_type: 'HT',
      status_buy: 1,
      status: 1,
      cost_price: 9.5 + (i % 5),
    });
    manifest.products += 1;
    manifest.ids.products.push({ id: pid, ref });
    const wh = i % 2 ? wh1 : wh2;
    const qty = i % 7 === 0 ? 0 : 5 + (i % 15) + (i % 3) * 0.5;
    if (qty > 0) {
      try {
        await api.post('/stockmovements', {
          product_id: pid,
          warehouse_id: wh,
          qty,
          type: 0,
          label: 'Seed opening stock',
          price: 9.5 + (i % 5),
        });
        const whRef = execFileSync(
          'sudo',
          ['mariadb', db, '-N', '-e', `SELECT ref FROM llx_entrepot WHERE rowid=${Number(wh)}`],
          { encoding: 'utf8' },
        ).trim();
        if (i === 0) {
          manifest.samples.stock = { productId: pid, sku: ref, qty, warehouseId: wh, warehouseRef: whRef };
        } else if (i === 1) {
          manifest.samples.stockWest = { productId: pid, sku: ref, qty, warehouseId: wh, warehouseRef: whRef };
        }
      } catch (e) {
        if (i === 0) console.warn('seed: stockmovement skipped:', String(e).slice(0, 120));
      }
    }
  }
}

async function seedCommercial() {
  const cust = manifest.ids.customers;
  const prod = manifest.ids.products;
  for (let i = 0; i < 20; i++) {
    const socid = cust[i % cust.length].id;
    const lines = [
      lineForProduct(prod[i % prod.length], i),
      ...(i % 4 === 0
        ? [{ fk_product: prod[(i + 1) % prod.length].id, qty: 1, subprice: 50 }]
        : []),
    ];
    const qid = await api.post('/proposals', {
      socid,
      date: now() - 86400 * (30 - i),
      date_livraison: now() + 86400 * 14,
      note_public: i % 6 === 0 ? 'Nota longa com desconto especial — 10%' : '',
      lines,
    });
    manifest.quotes += 1;
    manifest.ids.quotes.push({ id: qid });
    if (i % 5 !== 0) {
      try {
        await api.post(`/proposals/${qid}/validate`, { notrigger: 0 });
      } catch {
        /* ponytail: validate may fail if module setup incomplete; export still has lines */
      }
    }
    let oid;
    if (i % 2 === 0) {
      try {
        oid = await api.post(`/orders/createfromproposal/${qid}`);
        manifest.ordersFromQuotes += 1;
        if (i === 0) manifest.samples.quoteToOrder = { quoteId: qid, orderId: oid };
      } catch {
        oid = await api.post('/orders', {
          socid,
          date: now() - 86400 * (20 - i),
          lines: [lineForProduct(prod[i % prod.length], i, 1)],
        });
      }
    } else {
      oid = await api.post('/orders', {
        socid,
        date: now() - 86400 * (20 - i),
        note_public: `Pedido independente ${i}`,
        lines: [lineForProduct(prod[i % prod.length], i, 1)],
      });
    }
    manifest.orders += 1;
    manifest.ids.orders.push({ id: oid, quoteId: qid });
    if (i % 3 !== 0) {
      try {
        await api.post(`/orders/${oid}/validate`, { notrigger: 0 });
      } catch {
        /* keep draft */
      }
    }
  }
}

async function seedInvoicesAndPayments() {
  const cust = manifest.ids.customers;
  const prod = manifest.ids.products;
  let partialInv;
  let fullInv;
  let openInv;
  let installmentInv;
  let creditSourceInv;
  let creditSourceSocId;
  let creditSourceInv2;
  let creditSourceSocId2;
  for (let i = 0; i < 40; i++) {
    const socid = cust[i % cust.length].id;
    const isCredit = i === 5 || i === 15;
    if (isCredit) {
      const srcInv = i === 5 ? creditSourceInv : creditSourceInv2;
      const srcSoc = i === 5 ? creditSourceSocId : creditSourceSocId2;
      if (!srcInv || !srcSoc) {
        throw new Error(`seed: credit note at i=${i} requires a validated source invoice first`);
      }
      const amount = i === 5 ? 120 : 80;
      const cnId = await api.post('/invoices', {
        socid: srcSoc,
        type: 2,
        date: now() - 86400 * (45 - i),
        lines: [{ desc: `Crédito serviço ${i}`, subprice: -amount, qty: 1 }],
      });
      manifest.creditNotes += 1;
      linkCreditNoteToInvoice(cnId, srcInv);
      try {
        await api.post(`/invoices/${cnId}/validate`, { notrigger: 0 });
      } catch (e) {
        throw new Error(`seed: credit note validate failed: ${e?.message ?? e}`);
      }
      if (i === 5) {
        manifest.samples.creditNoteId = cnId;
        manifest.samples.creditNoteSourceInvoiceId = srcInv;
        manifest.samples.creditNoteAmount = amount;
      } else {
        manifest.samples.creditNote2Id = cnId;
        manifest.samples.creditNote2SourceInvoiceId = srcInv;
        manifest.samples.creditNote2Amount = amount;
      }
      continue;
    }
    const inv = await api.post('/invoices', {
      socid,
      type: 0,
      date: now() - 86400 * (45 - i),
      lines: [lineForProduct(prod[i % prod.length], i, 1)],
    });
    manifest.invoices += 1;
    manifest.ids.invoices.push({ id: inv });
    if (i % 4 === 0) continue; // leave draft
    try {
      await api.post(`/invoices/${inv}/validate`, { notrigger: 0 });
    } catch {
      continue;
    }
    if (!creditSourceInv) {
      creditSourceInv = inv;
      creditSourceSocId = socid;
    } else if (!creditSourceInv2 && inv !== creditSourceInv) {
      creditSourceInv2 = inv;
      creditSourceSocId2 = socid;
    }
    if (i === 1) {
      partialInv = inv;
      await payCustomerInvoice(inv, '40.00', { close: 'no' });
      manifest.samples.partialInvoice = { id: inv, firstPayment: 40 };
    } else if (i === 2) {
      fullInv = inv;
      await payCustomerInvoice(inv, null, { close: 'yes' });
    } else if (i === 3) {
      openInv = inv;
    } else if (i === 4) {
      installmentInv = inv;
      await payCustomerInvoice(inv, '25.00', { close: 'no' });
      await payCustomerInvoice(inv, '25.00', { close: 'no' });
      manifest.samples.installmentInvoice = { id: inv, payments: [25, 25], expectPartial: true };
    } else if (i % 7 === 0) {
      await payCustomerInvoice(inv, null, { close: 'yes' });
    }
  }
  manifest.samples.partialInvoice = manifest.samples.partialInvoice ?? { id: partialInv };
  manifest.samples.fullPaidInvoice = { id: fullInv };
  manifest.samples.openInvoice = { id: openInv };
  if (!manifest.samples.installmentInvoice && installmentInv) {
    manifest.samples.installmentInvoice = { id: installmentInv };
  }
}

async function seedSupplierDocs() {
  const prod = manifest.ids.products;
  for (let i = 0; i < 8; i++) {
    const socid = manifest.ids.suppliers[i % manifest.ids.suppliers.length].id;
    const ff = await api.post('/supplierinvoices', {
      socid,
      date: now() - 86400 * i,
      lines: [{ fk_product: prod[i % prod.length].id, qty: 1 + (i % 2), subprice: 300 + i * 7 }],
    });
    manifest.supplierInvoices += 1;
    manifest.ids.supplierInvoices.push({ id: ff });
    if (i % 4 === 0) continue; // one draft per run
    await api.post(`/supplierinvoices/${ff}/validate`, { notrigger: 0 });
    if (i === 1) {
      await paySupplierInvoice(ff, '150.00', { close: 'no' });
      manifest.samples.supplierBillPartial = { id: ff, payment: 150 };
    } else if (i === 2) {
      await paySupplierInvoice(ff, null, { close: 'yes' });
    }
  }
}

await status();
ensureBankAccount();
await seedThirdParties();
await seedContacts();
await seedProductsAndStock();
await seedCommercial();
await seedInvoicesAndPayments();
await seedSupplierDocs();

const out = path.join(__dir, 'seed-manifest.json');
fs.writeFileSync(out, JSON.stringify(manifest, null, 2));
console.log('seed ok', manifest.version, 'run', RUN);