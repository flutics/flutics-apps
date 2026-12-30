#!/usr/bin/env node
/**
 * Seed Dolibarr via REST API (fictional data only).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dolibarrClient } from './lib/dolibarr-api.mjs';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const RUN = process.env.DOLI_SEED_RUN ?? String(Date.now()).slice(-6);
const apiKey = process.env.DOLI_API_KEY ?? fs.readFileSync(path.join(__dir, '.dolibarr-api-key'), 'utf8').trim();
const base = process.env.DOLI_URL ?? 'http://127.0.0.1';
const api = dolibarrClient(base, apiKey);

const manifest = {
  version: null,
  customers: 0,
  suppliers: 0,
  contacts: 0,
  products: 0,
  warehouses: [],
  quotes: 0,
  orders: 0,
  invoices: 0,
  payments: 0,
  supplierOrders: 0,
  supplierInvoices: 0,
  ids: { customers: [], suppliers: [], products: [], quotes: [], orders: [], invoices: [] },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

function pad(n, i) {
  return String(i).padStart(n, '0');
}

async function seedThirdParties() {
  for (let i = 0; i < 18; i++) {
    const [name, code, vat, addr, city, note] = customerNames[i % customerNames.length];
    const id = await api.post('/thirdparties', {
      name: `${name} ${pad(3, i + 1)}`,
      name_alias: note || `Cliente ${i + 1}`,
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
      tva_intra: vat,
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
      } catch (e) {
        // ponytail: stock API varies by setup; export script can synthesize opening stock rows.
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
      { desc: 'Line A', product_ref: prod[i % prod.length].ref, qty: 2 + (i % 3), subprice: 100 + i },
      ...(i % 4 === 0
        ? [{ desc: 'Zero qty edge', product_ref: prod[(i + 1) % prod.length].ref, qty: 0, subprice: 50 }]
        : []),
    ];
    const qid = await api.post('/proposals', {
      socid,
      date: Math.floor(Date.now() / 1000) - 86400 * (30 - i),
      date_livraison: Math.floor(Date.now() / 1000) + 86400 * 14,
      note_public: i % 6 === 0 ? 'Nota longa com desconto especial — 10%' : '',
      lines,
    });
    manifest.quotes += 1;
    manifest.ids.quotes.push({ id: qid });
    if (i % 3 === 0) {
      try {
        await api.post(`/proposals/${qid}/validate`, { notrigger: 0 });
      } catch {
        /* draft quotes are fine for export */
      }
    }
    const oid = await api.post('/orders', {
      socid,
      date: Math.floor(Date.now() / 1000) - 86400 * (20 - i),
      note_public: i % 5 === 0 ? `Ligado à proposta ${qid}` : '',
      lines: [{ product_ref: prod[i % prod.length].ref, qty: 1 + (i % 4), subprice: 95 + i }],
    });
    manifest.orders += 1;
    manifest.ids.orders.push({ id: oid, quoteId: qid });
    if (i % 2 === 0) {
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
  for (let i = 0; i < 40; i++) {
    const socid = cust[i % cust.length].id;
    const total = 500 + i * 11.37;
    const inv = await api.post('/invoices', {
      socid,
      type: i % 11 === 0 ? 2 : 0,
      date: Math.floor(Date.now() / 1000) - 86400 * (45 - i),
      lines: [{ desc: 'Service', subprice: total, qty: 1 }],
    });
    manifest.invoices += 1;
    manifest.ids.invoices.push({ id: inv });
    if (i % 4 !== 0) {
      try {
        await api.post(`/invoices/${inv}/validate`, { notrigger: 0 });
      } catch {
        /* draft invoices skipped for payments */
      }
    }
    if ((i % 5 === 1 || i % 6 === 2) && i % 4 !== 0) {
      try {
        await api.post('/invoices/paymentsdistributed', {
          arrayofamounts: { [inv]: i % 6 === 2 ? total : Math.round(total * 50) / 100 },
          datepaye: Math.floor(Date.now() / 1000),
          paiementid: 6,
          paymentid: 0,
        });
        manifest.payments += 1;
      } catch {
        /* export.mjs synthesizes payment rows from llx_paiement when present */
      }
    }
  }
}

async function seedSupplierDocs() {
  for (let i = 0; i < 8; i++) {
    const socid = manifest.ids.suppliers[i % manifest.ids.suppliers.length].id;
    await api.post('/supplierinvoices', {
      socid,
      date: Math.floor(Date.now() / 1000) - 86400 * i,
      lines: [{ desc: 'Matéria-prima', subprice: 300 + i * 7, qty: 1 }],
    });
    manifest.supplierInvoices += 1;
  }
}

await status();
await seedThirdParties();
await seedContacts();
await seedProductsAndStock();
await seedCommercial();
await seedInvoicesAndPayments();
await seedSupplierDocs();

const out = path.join(__dir, 'seed-manifest.json');
fs.writeFileSync(out, JSON.stringify(manifest, null, 2));
console.log('seed ok', manifest.version, JSON.stringify(manifest, null, 0).slice(0, 200));