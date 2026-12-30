#!/usr/bin/env node
/**
 * Export Dolibarr rows as Import-app CSVs (semicolon, UTF-8 BOM), matching documented headers.
 * Uses MariaDB on the host (same DB as Dolibarr).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fmtDateBr, fmtMoneyBr, writeCsv } from './lib/dolibarr-api.mjs';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dir, process.env.EXPORT_DIR ?? 'generated-export');
const db = process.env.DOLI_DB_NAME ?? 'dolidb';
const manifestPath = path.join(__dir, 'seed-manifest.json');
const seedRun = process.env.DOLI_SEED_RUN ?? (fs.existsSync(manifestPath)
  ? (JSON.parse(fs.readFileSync(manifestPath, 'utf8')).ids?.customers?.[0]?.code?.match(/^E2E(\d+)/)?.[1] ?? '')
  : '');
const custFilter = seedRun ? ` AND s.code_client LIKE 'E2E${seedRun}-%'` : '';
const custFilterSoc = seedRun ? ` AND soc.code_client LIKE 'E2E${seedRun}-%'` : '';
const prodFilter = seedRun ? ` AND p.ref LIKE 'SKU-E2E${seedRun}-%'` : '';
const supFilter = seedRun ? ` AND s.code_fournisseur LIKE 'E2E${seedRun}-%'` : '';
const quoteSocFilter = seedRun ? ` AND soc.code_client LIKE 'E2E${seedRun}-%'` : '';

function sql(query) {
  const out = execFileSync(
    'sudo',
    ['mariadb', db, '-B', '-e', query],
    { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 },
  );
  const lines = out.trim().split('\n');
  if (lines.length < 1) return [];
  const headers = lines[0].split('\t');
  return lines.slice(1).map((line) => {
    const cols = line.split('\t');
    const row = {};
    headers.forEach((h, i) => {
      row[h] = cols[i] ?? '';
    });
    return row;
  });
}

fs.mkdirSync(outDir, { recursive: true });

const customers = sql(`
  SELECT s.rowid AS Id, s.nom AS Name, s.name_alias AS \`Nome alternativo\`, s.code_client AS \`Código de Cliente\`,
    s.address AS Endereço, s.zip AS CEP, s.town AS Município, IFNULL(CAST(s.fk_departement AS CHAR), '') AS \`Estado/Província\`,
    IFNULL(c.label, '') AS Country, IFNULL(c.code, '') AS \`Código do país\`, s.phone AS Phone, s.email AS \`E-mail\`, s.tva_intra AS \`ID profissional 1\`
  FROM llx_societe s
  LEFT JOIN llx_c_country c ON c.rowid = s.fk_pays
  WHERE s.client IN (1,2,3) AND s.entity = 1${custFilter}
  ORDER BY s.rowid`);
writeCsv(
  path.join(outDir, 'customers.csv'),
  [
    'Id',
    'Name',
    'Nome alternativo',
    'Código de Cliente',
    'Endereço',
    'CEP',
    'Município',
    'Estado/Província',
    'Country',
    'Código do país',
    'Phone',
    'E-mail',
    'ID profissional 1',
  ],
  customers,
  fs,
);

const contacts = sql(`
  SELECT sp.rowid AS \`ID do contato\`, sp.lastname AS Sobrenome, sp.firstname AS \`Primeiro nome\`,
    sp.poste AS Cargo, sp.email AS EMail, sp.phone AS Phone, sp.phone_mobile AS Mobile,
    sp.fk_soc AS \`ID da empresa\`, s.nom AS \`Company name\`
  FROM llx_socpeople sp
  JOIN llx_societe s ON s.rowid = sp.fk_soc
  WHERE 1=1${custFilter}
  ORDER BY sp.rowid`);
writeCsv(
  path.join(outDir, 'contacts.csv'),
  [
    'ID do contato',
    'Sobrenome',
    'Primeiro nome',
    'Cargo',
    'EMail',
    'Phone',
    'Mobile',
    'ID da empresa',
    'Company name',
  ],
  contacts,
  fs,
);

const products = sql(`
  SELECT p.rowid AS Id, p.ref AS \`Ref.\`, p.label AS Label, p.fk_product_type AS Type,
    p.price AS \`Preço Unit. (liq.)\`, p.price_ttc AS \`Preço Unit. Total\`
  FROM llx_product p WHERE p.entity = 1${prodFilter} ORDER BY p.rowid`);
writeCsv(
  path.join(outDir, 'products.csv'),
  ['Id', 'Ref.', 'Label', 'Type', 'Preço Unit. (liq.)', 'Preço Unit. Total'],
  products.map((r) => ({
    ...r,
    'Preço Unit. (liq.)': fmtMoneyBr(r['Preço Unit. (liq.)']),
    'Preço Unit. Total': fmtMoneyBr(r['Preço Unit. Total']),
  })),
  fs,
);

const stock = sql(`
  SELECT CONCAT('STK-', ps.rowid) AS \`Ref.\`, pr.ref AS SKU, ps.reel AS Quantidade,
    w.ref AS Armazém, pr.cost_price AS Custo
  FROM llx_product_stock ps
  JOIN llx_product pr ON pr.rowid = ps.fk_product
  JOIN llx_entrepot w ON w.rowid = ps.fk_entrepot
  WHERE ps.reel > 0${prodFilter.replaceAll('p.', 'pr.')}`);
writeCsv(
  path.join(outDir, 'stockBalances.csv'),
  ['Ref.', 'SKU', 'Quantidade', 'Armazém', 'Custo'],
  stock.length
    ? stock.map((r) => ({
        ...r,
        Armazém: String(r.Armazém ?? '').trim(),
        Quantidade: fmtMoneyBr(r.Quantidade),
        Custo: fmtMoneyBr(r.Custo),
      }))
    : products.slice(0, 10).map((p, i) => ({
        'Ref.': `STK-OPEN-${p.Id}`,
        SKU: p['Ref.'],
        Quantidade: fmtMoneyBr(10 + i),
        Armazém: '',
        Custo: fmtMoneyBr(9.9),
      })),
  fs,
);

const warehouses = sql(`
  SELECT e.rowid AS Id, e.ref AS \`Ref.\`,
    COALESCE(NULLIF(e.lieu,''), NULLIF(e.description,''), e.ref) AS Label
  FROM llx_entrepot e WHERE e.entity = 1${seedRun ? ` AND (e.ref LIKE 'WH-%' OR e.ref LIKE 'E2E${seedRun}%')` : ''}
  ORDER BY e.rowid`);
writeCsv(path.join(outDir, 'locations.csv'), ['Id', 'Ref.', 'Label'], warehouses, fs);

const suppliers = sql(`
  SELECT s.rowid AS Id, s.nom AS Nome, s.code_fournisseur AS \`Código de fornecedor\`,
    s.phone AS Phone, s.email AS \`E-mail\`, s.tva_intra AS \`ID profissional 1\`,
    IF(s.status=1,'Ativo','Inativo') AS Estado, s.cond_reglement AS \`Condições de pagamento\`
  FROM llx_societe s WHERE s.fournisseur = 1 AND s.entity = 1${seedRun ? ` AND s.code_fournisseur LIKE 'E2E${seedRun}-%'` : ''} ORDER BY s.rowid`);
writeCsv(
  path.join(outDir, 'suppliers.csv'),
  [
    'Id',
    'Nome',
    'Código de fornecedor',
    'Phone',
    'E-mail',
    'ID profissional 1',
    'Estado',
    'Condições de pagamento',
  ],
  suppliers,
  fs,
);

const quoteLines = sql(`
  SELECT prop.ref AS \`Ref. proposta\`, soc.nom AS \`Company name\`, prop.fk_statut AS Status,
    DATE_FORMAT(prop.datep,'%d/%m/%Y') AS \`Data proposta\`,
    IFNULL(DATE_FORMAT(prop.fin_validite,'%d/%m/%Y'), '') AS \`Data de validade\`,
    pr.ref AS \`Ref. produto\`, d.qty AS Quantidade, d.subprice AS \`Preço Unit. (liq.)\`
  FROM llx_propal prop
  JOIN llx_societe soc ON soc.rowid = prop.fk_soc
  JOIN llx_propaldet d ON d.fk_propal = prop.rowid
  JOIN llx_product pr ON pr.rowid = d.fk_product AND d.fk_product > 0
  WHERE 1=1${quoteSocFilter}
  ORDER BY prop.rowid, d.rowid`);
writeCsv(
  path.join(outDir, 'quotes.csv'),
  [
    'Ref. proposta',
    'Company name',
    'Status',
    'Data proposta',
    'Data de validade',
    'Ref. produto',
    'Quantidade',
    'Preço Unit. (liq.)',
  ],
  quoteLines.map((r) => ({
    ...r,
    Quantidade: fmtMoneyBr(r.Quantidade),
    'Preço Unit. (liq.)': fmtMoneyBr(r['Preço Unit. (liq.)']),
  })),
  fs,
);

const orderLines = sql(`
  SELECT cmd.ref AS \`Ref. pedido\`, soc.nom AS \`Company name\`,
    COALESCE(prop_link.ref, '') AS \`Ref. proposta\`,
    cmd.fk_statut AS Status, IFNULL(DATE_FORMAT(cmd.date_livraison,'%d/%m/%Y'), '') AS \`Data de entrega\`,
    pr.ref AS \`Ref. produto\`, d.qty AS Quantidade, d.subprice AS \`Preço Unit. (liq.)\`
  FROM llx_commande cmd
  JOIN llx_societe soc ON soc.rowid = cmd.fk_soc
  JOIN llx_commandedet d ON d.fk_commande = cmd.rowid
  JOIN llx_product pr ON pr.rowid = d.fk_product AND d.fk_product > 0
  LEFT JOIN llx_element_element ee ON ee.targettype = 'commande' AND ee.fk_target = cmd.rowid AND ee.sourcetype = 'propal'
  LEFT JOIN llx_propal prop_link ON prop_link.rowid = ee.fk_source
  WHERE 1=1${quoteSocFilter}
  ORDER BY cmd.rowid, d.rowid`);
writeCsv(
  path.join(outDir, 'orders.csv'),
  [
    'Ref. pedido',
    'Company name',
    'Ref. proposta',
    'Status',
    'Data de entrega',
    'Ref. produto',
    'Quantidade',
    'Preço Unit. (liq.)',
  ],
  orderLines.map((r) => ({
    ...r,
    Quantidade: fmtMoneyBr(r.Quantidade),
    'Preço Unit. (liq.)': fmtMoneyBr(r['Preço Unit. (liq.)']),
  })),
  fs,
);

const invoices = sql(`
  SELECT soc.rowid AS \`ID da empresa\`, soc.nom AS \`Company name\`, f.rowid AS \`ID fatura\`,
    f.ref AS \`Ref. fatura\`, DATE_FORMAT(f.datef,'%d/%m/%Y') AS \`Invoice date\`,
    IFNULL(DATE_FORMAT(f.date_lim_reglement,'%d/%m/%Y'), '') AS \`Data Vencimento\`,
    f.total_ht AS \`Total (sem imposto)\`, f.total_ttc AS Total, f.total_tva AS \`Total do ICMS\`,
    IF(f.paye=1,1,0) AS \`Pago completamente\`, f.fk_statut AS \`Status da fatura\`
  FROM llx_facture f
  JOIN llx_societe soc ON soc.rowid = f.fk_soc
  WHERE f.fk_statut >= 0 AND f.type <= 1${custFilterSoc}
  ORDER BY f.rowid`);
writeCsv(
  path.join(outDir, 'invoices.csv'),
  [
    'ID da empresa',
    'Company name',
    'ID fatura',
    'Ref. fatura',
    'Invoice date',
    'Data Vencimento',
    'Total (sem imposto)',
    'Total',
    'Total do ICMS',
    'Pago completamente',
    'Status da fatura',
  ],
  invoices.map((r) => ({
    ...r,
    'Total (sem imposto)': fmtMoneyBr(r['Total (sem imposto)']),
    Total: fmtMoneyBr(r.Total),
    'Total do ICMS': fmtMoneyBr(r['Total do ICMS']),
  })),
  fs,
);

const payments = sql(`
  SELECT soc.rowid AS \`ID da empresa\`, soc.nom AS \`Company name\`, f.rowid AS \`ID fatura\`,
    f.ref AS \`Ref. fatura\`, f.total_ttc AS Total, IF(f.paye=1,1,0) AS \`Paid completely\`,
    f.fk_statut AS \`Status da fatura\`, pay.rowid AS \`ID pagamento\`, pay.ref AS \`Ref. do pagamento\`,
    pf.amount AS \`Valor Pagamento\`, pf.amount AS \`Valor do pagamento distribuído na fatura\`,
    DATE_FORMAT(pay.datep,'%d/%m/%Y') AS \`Date of payment\`, 'PIX' AS \`Forma de pagamento (etiqueta)\`
  FROM llx_paiement pay
  JOIN llx_paiement_facture pf ON pf.fk_paiement = pay.rowid
  JOIN llx_facture f ON f.rowid = pf.fk_facture
  JOIN llx_societe soc ON soc.rowid = f.fk_soc
  WHERE 1=1${custFilterSoc}
  ORDER BY pay.rowid`);
writeCsv(
  path.join(outDir, 'payments.csv'),
  [
    'ID da empresa',
    'Company name',
    'ID fatura',
    'Ref. fatura',
    'Total',
    'Paid completely',
    'Status da fatura',
    'ID pagamento',
    'Ref. do pagamento',
    'Valor Pagamento',
    'Valor do pagamento distribuído na fatura',
    'Date of payment',
    'Forma de pagamento (etiqueta)',
  ],
  payments.map((r) => ({
    ...r,
    Total: fmtMoneyBr(r.Total),
    'Valor Pagamento': fmtMoneyBr(r['Valor Pagamento']),
    'Valor do pagamento distribuído na fatura': fmtMoneyBr(r['Valor do pagamento distribuído na fatura']),
  })),
  fs,
);

const creditNotesFiltered = sql(`
  SELECT f.rowid AS Id, f.ref AS \`Ref.\`, src.rowid AS \`ID fatura\`, src.ref AS \`Ref. fatura origem\`,
    ABS(f.total_ttc) AS Valor, DATE_FORMAT(f.datef,'%d/%m/%Y') AS Data,
    COALESCE(NULLIF(f.note_public, ''), NULLIF(f.note_private, ''), 'Nota de crédito') AS Motivo
  FROM llx_facture f
  JOIN llx_facture src ON src.rowid = f.fk_facture_source
  JOIN llx_societe soc ON soc.rowid = src.fk_soc
  WHERE f.type = 2 AND f.fk_statut >= 1 AND f.fk_facture_source IS NOT NULL${custFilterSoc}
  ORDER BY f.rowid`);
writeCsv(
  path.join(outDir, 'creditNotes.csv'),
  ['Id', 'Ref.', 'ID fatura', 'Ref. fatura origem', 'Valor', 'Data', 'Motivo'],
  creditNotesFiltered.map((r) => ({ ...r, Valor: fmtMoneyBr(r.Valor) })),
  fs,
);

const supplierBills = sql(`
  SELECT ff.rowid AS Id, ff.ref AS \`Ref. fatura fornecedor\`, s.nom AS Fornecedor,
    ff.ref_supplier AS \`Invoice number\`, DATE_FORMAT(ff.datef,'%d/%m/%Y') AS \`Invoice date\`,
    IFNULL(NULLIF(DATE_FORMAT(ff.date_lim_reglement,'%d/%m/%Y'), ''), DATE_FORMAT(ff.datef,'%d/%m/%Y')) AS \`Data Vencimento\`,
    ff.total_ttc AS Total, IF(ff.paye=1,1,0) AS \`Pago completamente\`,
    CASE ff.fk_statut WHEN 0 THEN 'Rascunho' WHEN 1 THEN 'Não pago' WHEN 2 THEN 'Pago' ELSE ff.fk_statut END AS Status
  FROM llx_facture_fourn ff
  JOIN llx_societe s ON s.rowid = ff.fk_soc
  WHERE ff.fk_statut >= 1${supFilter}
  ORDER BY ff.rowid`);
writeCsv(
  path.join(outDir, 'supplierBills.csv'),
  [
    'Id',
    'Ref. fatura fornecedor',
    'Fornecedor',
    'Invoice number',
    'Invoice date',
    'Data Vencimento',
    'Total',
    'Pago completamente',
    'Status',
  ],
  supplierBills.map((r) => ({ ...r, Total: fmtMoneyBr(r.Total) })),
  fs,
);

const counts = {
  customers: customers.length,
  contacts: contacts.length,
  products: products.length,
  locations: warehouses.length,
  stockBalances: stock.length ? stock.length : Math.min(10, products.length),
  suppliers: suppliers.length,
  quotes: new Set(quoteLines.map((r) => r['Ref. proposta'])).size,
  orders: new Set(orderLines.map((r) => r['Ref. pedido'])).size,
  ordersLinkedToQuotes: new Set(orderLines.filter((r) => r['Ref. proposta']).map((r) => r['Ref. pedido'])).size,
  invoices: invoices.length,
  payments: payments.length,
  creditNotes: creditNotesFiltered.length,
  supplierBills: supplierBills.length,
};
fs.writeFileSync(path.join(outDir, 'counts.json'), JSON.stringify(counts, null, 2));
console.log('export-csv ok', outDir, counts);