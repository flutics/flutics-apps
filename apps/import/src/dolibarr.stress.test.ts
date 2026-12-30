import { describe, expect, it, vi } from 'vitest';
import {
  buildColumnMap,
  buildPlan,
  decodeCsv,
  detectDelimiterFromHeader,
  emptyRefBundle,
  errorsToCsv,
  parseCsv,
  parseDate,
  parseImportQty,
  parseMoneyToMinor,
  planErrors,
  refBundleFromRows,
  runImport,
  type EntityId,
  type ImportIo,
  type RefBundle,
} from './dolibarr';

function latin1Buffer(text: string): ArrayBuffer {
  return Uint8Array.from([...text].map((c) => c.charCodeAt(0))).buffer;
}

function pad(n: number, width = 3): string {
  return String(n).padStart(width, '0');
}

function makeIo(opts?: { failRefs?: Set<string>; knownItems?: string[] }) {
  const sales = new Map<string, Record<string, unknown>>();
  const billing = new Map<string, Record<string, unknown>>();
  const docs = new Map<string, Record<string, unknown>>();
  const suppliers = new Map<string, Record<string, unknown>>();
  const bills = new Map<string, Record<string, unknown>>();
  const stocks = new Map<string, Record<string, unknown>>();
  const items = new Map<string, Record<string, unknown>>();
  for (const ref of opts?.knownItems ?? []) items.set(ref, { externalRef: ref });
  const batches = new Map<string, { imported: number; updated: number; errors: unknown[] }>();
  const calls: string[] = [];
  const failRefs = opts?.failRefs ?? new Set<string>();

  const action = vi.fn(async (id: string, args: Record<string, unknown>) => {
    calls.push(id);
    const ref = String(args.external_ref ?? '');
    if (failRefs.has(ref)) throw new Error(`falha simulada em ${id}`);
    switch (id) {
      case 'sales.upsert_account_v1':
        sales.set(`account:${ref}`, { kind: 'account', external_ref: ref, id: `sa-${ref}` });
        break;
      case 'sales.upsert_contact_v1':
        sales.set(`contact:${ref}`, { kind: 'contact', external_ref: ref, id: `sc-${ref}` });
        break;
      case 'sales.upsert_product_v1':
        sales.set(`product:${ref}`, { kind: 'product', external_ref: ref, id: `sp-${ref}` });
        break;
      case 'billing.upsert_client_v1':
        billing.set(`client:${ref}`, { entity: 'client', external_ref: ref, id: `bc-${ref}` });
        break;
      case 'billing.upsert_invoice_v1':
        billing.set(`invoice:${ref}`, { entity: 'invoice', external_ref: ref, id: `bi-${ref}` });
        break;
      case 'billing.upsert_payment_v1':
        billing.set(`payment:${ref}`, { entity: 'payment', external_ref: ref, id: `bp-${ref}` });
        break;
      case 'billing.upsert_credit_note_v1':
        billing.set(`credit_note:${ref}`, { entity: 'credit_note', external_ref: ref, id: `bcn-${ref}` });
        break;
      case 'inventory.upsert_location_v1':
        stocks.set(`loc:${String(args.code)}`, { code: String(args.code), id: `loc-${args.code}` });
        return { row_count: 1 };
      case 'sales.upsert_quote_v1':
        docs.set(`quote:${ref}`, { kind: 'quote', external_ref: ref, id: `sq-${ref}` });
        break;
      case 'sales.upsert_order_v1':
        docs.set(`order:${ref}`, { kind: 'order', external_ref: ref, id: `so-${ref}` });
        break;
      case 'inventory.upsert_supplier_v1':
        suppliers.set(ref, { external_ref: ref, id: `sup-${ref}` });
        break;
      case 'billing.upsert_bill_v1':
        bills.set(ref, { external_ref: ref, id: `bill-${ref}` });
        break;
      case 'inventory.import_stock_balance_v1':
        stocks.set(ref, { external_ref: ref, id: `sb-${ref}` });
        break;
      case 'inventory.import_items_v1': {
        const importId = String(args.import_id);
        const rows = args.rows as Array<Record<string, unknown>>;
        let imported = 0;
        let updated = 0;
        for (const row of rows) {
          const itemRef = String(row.externalRef);
          if (items.has(itemRef)) updated += 1;
          else {
            imported += 1;
            items.set(itemRef, row);
          }
        }
        batches.set(importId, { imported, updated, errors: [] });
        return { row_count: rows.length };
      }
    }
    return { row_count: 1 };
  });

  const query = vi.fn(async (id: string, args?: Record<string, unknown>) => {
    if (id === 'sales_ref_lookup') {
      const ref = String(args?.external_ref ?? '');
      const hit = sales.get(`account:${ref}`);
      return { rows: hit ? [hit] : [] };
    }
    if (id === 'item_import_lookup') {
      const batch = batches.get(String(args?.import_id ?? '')) ?? { imported: 0, updated: 0, errors: [] };
      return { rows: [{ imported: batch.imported, updated: batch.updated, skipped: 0, errors: batch.errors }] };
    }
    return { rows: [] };
  });

  const io: ImportIo = { action, query };
  const refs = (): RefBundle => {
    const stockRows = [...stocks.values()].filter((r) => r.external_ref);
    const locRows = [...stocks.values()].filter((r) => r.code);
    return refBundleFromRows(
      [...sales.values()],
      [...billing.values()],
      [...suppliers.values()],
      [...bills.values()],
      [...docs.values()],
      stockRows,
      locRows,
    );
  };

  return { io, refs, calls, sales, billing, docs, suppliers, bills, stocks, items };
}

describe('stress suite: encoding and CSV quirks', () => {
  it('decodes UTF-8 BOM and windows-1252 Latin-1 packs and strips BOM', () => {
    const text = 'Indústria & Comércio Ltda.;José;São Paulo';
    const utf8 = new TextEncoder().encode(`\uFEFF${text}`);
    expect(decodeCsv(utf8.buffer as ArrayBuffer)).toBe(text);
    const latin1 = decodeCsv(latin1Buffer(text));
    expect(latin1).toBe(text);

    const csv = decodeCsv(
      latin1Buffer('Id;Nome;Código do Cliente;Cidade;País\n1;Indústria & Comércio Ltda.;CLI-1;São Paulo;Brasil\n'),
    );
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: { customers: parseCsv(csv) },
      refs: emptyRefBundle(),
    });
    expect(plan.stats.customers.new).toBe(1);
    expect(plan.stats.customers.errors).toBe(0);
    expect(plan.rows[0].payload).toMatchObject({
      legal_name: 'Indústria & Comércio Ltda.',
      city: 'São Paulo',
      country: 'BR',
    });
  });

  it('handles comma and semicolon delimiters, quoted commas, newlines and escaped quotes', () => {
    expect(detectDelimiterFromHeader('"Nome; Razão",Cidade')).toBe(',');
    expect(detectDelimiterFromHeader('Id;Nome;Observações')).toBe(';');

    const comma = parseCsv(
      '\uFEFFsep=,\r\nId,Name,Address,City\r\n7, "Comércio ""Sol"" Ltda" ,"Rua A, 10\nBloco 2", São Paulo \r\n',
    );
    expect(comma.delimiter).toBe(',');
    expect(comma.headers).toEqual(['Id', 'Name', 'Address', 'City']);
    expect(comma.rows).toEqual([['7', ' Comércio "Sol" Ltda ', 'Rua A, 10\nBloco 2', ' São Paulo ']]);
    const plan = buildPlan({
      preset: 'generic',
      tables: { customers: comma },
      refs: emptyRefBundle(),
    });
    expect(plan.stats.customers.new).toBe(1);
    expect(plan.rows[0].payload).toMatchObject({
      legal_name: 'Comércio "Sol" Ltda',
      line1: 'Rua A, 10\nBloco 2',
      city: 'São Paulo',
    });

    const semicolon = parseCsv(
      ' ID ; Nome ; E-mail \n 1 ;  José  ; jose@example.test \n2;"Aspas; internas";maria@example.test\n',
    );
    expect(semicolon.headers).toEqual(['ID', 'Nome', 'E-mail']);
    expect(semicolon.rows[0]).toEqual([' 1 ', '  José  ', ' jose@example.test ']);
    expect(semicolon.rows[1]).toEqual(['2', 'Aspas; internas', 'maria@example.test']);
  });

  it('keeps unquoted inch marks inside cells without derailing the row parser', () => {
    const table = parseCsv(
      'Ref.;Label;Preço Unitário\nP1;Tubo 1/2" x 30;R$ 10,00\nP2;"Conector ""T"" 3/4";R$ 20,00\n',
    );
    expect(table.unclosedQuoteLine).toBeUndefined();
    expect(table.rows).toEqual([
      ['P1', 'Tubo 1/2" x 30', 'R$ 10,00'],
      ['P2', 'Conector "T" 3/4', 'R$ 20,00'],
    ]);
    const plan = buildPlan({ preset: 'dolibarr', tables: { products: table }, refs: emptyRefBundle() });
    expect(plan.stats.products.new).toBe(2);
    expect(plan.stats.products.errors).toBe(0);
    expect(plan.rows[0].payload).toMatchObject({ name: 'Tubo 1/2" x 30', list_price_minor: '1000' });
    expect(plan.rows[1].payload).toMatchObject({ name: 'Conector "T" 3/4', list_price_minor: '2000' });
  });

  it('maps case, accent and natural PT header variations', () => {
    const cm = buildColumnMap('dolibarr', 'customers', [
      'ID',
      'NOME',
      'NOME FANTASIA',
      'CÓDIGO DO CLIENTE',
      'CPF/CNPJ',
      'E-MAIL',
      'TELEFONE',
      'ENDEREÇO',
      'MUNICÍPIO',
      'ESTADO',
      'CEP',
      'PAÍS',
    ]);
    expect(cm).toMatchObject({
      id: 'ID',
      name: 'NOME',
      trade_name: 'NOME FANTASIA',
      code: 'CÓDIGO DO CLIENTE',
      tax_id: 'CPF/CNPJ',
      email: 'E-MAIL',
      phone: 'TELEFONE',
      line1: 'ENDEREÇO',
      city: 'MUNICÍPIO',
      region: 'ESTADO',
      postal_code: 'CEP',
      country: 'PAÍS',
    });
    expect(
      buildColumnMap('dolibarr', 'products', ['REF.', 'RÓTULO', 'PREÇO UNITÁRIO', 'ESTOQUE MÍNIMO', 'PREÇO DE CUSTO']),
    ).toMatchObject({
      sku: 'REF.',
      name: 'RÓTULO',
      price: 'PREÇO UNITÁRIO',
      min_qty: 'ESTOQUE MÍNIMO',
      cost: 'PREÇO DE CUSTO',
    });
    expect(
      buildColumnMap('dolibarr', 'quotes', [
        'Ref. da proposta',
        'Código do Cliente',
        'Preço Unitário',
        'Desconto da linha',
      ]),
    ).toMatchObject({
      code: 'Ref. da proposta',
      number: 'Ref. da proposta',
      customer_code: 'Código do Cliente',
      unit_price: 'Preço Unitário',
      line_discount: 'Desconto da linha',
    });
    expect(
      buildColumnMap('dolibarr', 'orders', [
        'Ref. do pedido',
        'Ref. da proposta',
        'Código do Cliente',
        'Preço Unitário',
        'Desconto da linha',
      ]),
    ).toMatchObject({
      code: 'Ref. do pedido',
      quote_ref: 'Ref. da proposta',
      customer_code: 'Código do Cliente',
      unit_price: 'Preço Unitário',
      line_discount: 'Desconto da linha',
    });
    expect(
      buildColumnMap('dolibarr', 'invoices', ['Ref. da fatura', 'Código do Cliente']),
    ).toMatchObject({
      code: 'Ref. da fatura',
      number: 'Ref. da fatura',
      customer_code: 'Código do Cliente',
    });
    expect(buildColumnMap('dolibarr', 'payments', ['Ref. da fatura']).invoice_ref).toBe('Ref. da fatura');
    expect(buildColumnMap('dolibarr', 'contacts', ['Código do Cliente']).account_code).toBe('Código do Cliente');
    expect(
      buildColumnMap('dolibarr', 'suppliers', ['Código do Fornecedor', 'CPF/CNPJ']),
    ).toMatchObject({ code: 'Código do Fornecedor', tax_id: 'CPF/CNPJ' });
  });
});

describe('stress suite: locale numbers and dates', () => {
  it('parses BR and US money formats including currency, signs and rounding', () => {
    for (const [raw, minor] of [
      ['1.234,56', 123456],
      ['1234.56', 123456],
      ['R$ 1.234,56', 123456],
      ['1 234,56', 123456],
      ['1,234.56', 123456],
      ['1234', 123400],
      ['0,00', 0],
      ['R$ -10,50', -1050],
      ['(10,00)', -1000],
      ['199.90000000', 19990],
      ['1.14500000', 115],
    ] as const) {
      expect(parseMoneyToMinor(raw), raw).toEqual({ ok: true, minor });
    }
    for (const bad of ['', '   ', 'abc', '1e3', '10,-', '1.2.3,4,5x']) {
      expect(parseMoneyToMinor(bad).ok, bad).toBe(false);
    }
  });

  it('parses BR and ISO dates with times and rejects invalid values or trailing text', () => {
    expect(parseDate('15/03/2024')).toEqual({ ok: true, iso: '2024-03-15T00:00:00Z' });
    expect(parseDate('15/01/2024 09:05')).toEqual({ ok: true, iso: '2024-01-15T09:05:00Z' });
    expect(parseDate('15/03/2024 10:20:30')).toEqual({ ok: true, iso: '2024-03-15T10:20:30Z' });
    expect(parseDate('2024-03-15')).toEqual({ ok: true, iso: '2024-03-15T00:00:00Z' });
    expect(parseDate('2024-03-15 10:20:30')).toEqual({ ok: true, iso: '2024-03-15T10:20:30Z' });
    for (const bad of [
      '32/01/2024',
      '29/02/2023',
      '15/03/0050',
      '15/03/2024 24:00',
      '15/03/2024 10:60',
      '15/03/2024 10:00:60',
      '15/03/2024 lixo',
      '15/03/2024T10:00',
      '2024-02-30',
      'not-a-date',
    ]) {
      expect(parseDate(bad).ok, bad).toBe(false);
    }
  });

  it('handles blank optional fields and zero/negative quantities and amounts', () => {
    const customers = parseCsv('Id;Nome\n1;Sem Endereço\n');
    const minimal = buildPlan({ preset: 'dolibarr', tables: { customers }, refs: emptyRefBundle() });
    expect(minimal.stats.customers).toMatchObject({ new: 1, errors: 0 });
    expect(minimal.rows[0].payload).toMatchObject({
      line1: '',
      city: '',
      email: '',
      phone: '',
      country: '',
    });

    const products = parseCsv(
      'Ref.;Label;Preço Unitário;Estoque Mínimo;Preço de custo\nZ;Grátis;0,00;0;\nN;Negativo;-0,01;1;abc\n',
    );
    const prodPlan = buildPlan({ preset: 'dolibarr', tables: { products }, refs: emptyRefBundle() });
    expect(prodPlan.stats.products).toMatchObject({ new: 1, errors: 1 });
    expect(prodPlan.rows[0].payload).toMatchObject({ list_price_minor: '0', min_qty: 0 });
    expect(prodPlan.rows[1].messages.some((m) => /negativo/i.test(m.text))).toBe(true);

    const invoices = parseCsv(
      'ID fatura;Ref. fatura;Código do Cliente;Total;Invoice date;Data Vencimento;Status\n1;F-ZERO;CLI;0,00;15/03/2024;15/04/2024;1\n2;F-NEG;CLI;-10,00;15/03/2024;15/04/2024;1\n',
    );
    const invPlan = buildPlan({
      preset: 'dolibarr',
      tables: { customers: parseCsv('Id;Nome;Código de Cliente\n1;Cliente;CLI\n'), invoices },
      refs: emptyRefBundle(),
    });
    expect(invPlan.stats.invoices).toMatchObject({ new: 1, errors: 1, warnings: 1 });
    expect(invPlan.rows.find((r) => r.entity === 'invoices' && r.classification === 'new')?.messages).toEqual([
      { level: 'warning', text: 'Total zero' },
    ]);
    expect(invPlan.rows.find((r) => r.externalRef.endsWith(':2'))?.messages.some((m) => /negativo/i.test(m.text))).toBe(
      true,
    );

    expect(parseImportQty('0').ok).toBe(false);
    expect(parseImportQty('-2').ok).toBe(false);
    expect(parseImportQty('12,5')).toEqual({ ok: true, qty: '12.5' });
  });
});

describe('stress suite: scale, idempotency and duplicates', () => {
  const CUSTOMERS = 300;
  const CONTACTS = 50;
  const PRODUCTS = 200;
  const STOCKS = 200;
  const SUPPLIERS = 50;
  const QUOTES = 100;
  const ORDERS = 100;
  const INVOICES = 100;
  const PAYMENTS = 100;
  const BILLS = 100;

  function customerName(i: number): string {
    return `${i % 2 ? 'Comércio' : 'Indústria'} Empresa ${pad(i)} Ltda`;
  }

  function buildPack() {
    const customers = ['Id;Nome;Código do Cliente;CPF/CNPJ;E-mail;Telefone;Cidade;Estado;CEP;País'];
    for (let i = 1; i <= CUSTOMERS; i += 1) {
      customers.push(
        `${i};${customerName(i)};CLI-${pad(i)};12.345.678/0001-${pad(i % 100, 2)};cli${pad(i)}@example.test;11999${pad(i, 4)};${i % 2 ? 'São Paulo' : 'Curitiba'};${i % 2 ? 'SP' : 'PR'};01310-${pad(i % 1000)};${i % 2 ? 'Brasil' : 'BR'}`,
      );
    }

    const contacts = ['ID do contato;Sobrenome;Primeiro nome;Cargo;EMail;Phone;ID da empresa'];
    for (let i = 1; i <= CONTACTS; i += 1) {
      contacts.push(`${i};Sobrenome${pad(i)};Contato;Compras;contato${pad(i)}@example.test;11988${pad(i, 4)};${i}`);
    }

    const products = ['Id;Ref.;Label;Preço Unitário;Categoria;Estoque Mínimo;Preço de custo'];
    for (let i = 1; i <= PRODUCTS; i += 1) {
      const price = i % 2 ? '1.234,56' : '1234.56';
      const cost = i % 3 === 0 ? '' : i % 2 ? 'R$ 99,50' : '99.50';
      products.push(
        `${300 + i};SKU-${pad(i)};Produto ${pad(i)} ${i % 2 ? 'Aço' : 'Inox'};${price};${i % 2 ? 'Ferragens' : 'Elétrica'};${i % 5};${cost}`,
      );
    }

    const stockBalances = ['Ref.;SKU;Quantidade;Armazém;Custo;Motivo'];
    for (let i = 1; i <= STOCKS; i += 1) {
      stockBalances.push(
        `STK-${pad(i)};SKU-${pad(i)};${i % 2 ? '12,5' : '7.25'};WH-${pad((i % 3) + 1, 2)};${i % 2 ? 'R$ 99,90' : '99.9'};Inventário inicial ${pad(i)}`,
      );
    }

    const suppliers = ['Id;Nome;Código do Fornecedor;CPF/CNPJ;E-mail;Telefone;Status;Condições de pagamento'];
    for (let i = 1; i <= SUPPLIERS; i += 1) {
      suppliers.push(
        `${700 + i};Fornecedor ${pad(i)} Ltda;FOR-${pad(i)};98.765.432/0001-${pad(i % 100, 2)};forn${pad(i)}@example.test;11333${pad(i, 4)};${i % 2 ? 'Ativo' : 'Inativo'};${i % 2 ? '30 dias' : '15 dias'}`,
      );
    }

    const quoteStatus = ['1', 'validada', '2', 'aceita'];
    const quotes = [
      'Ref. da proposta;Company name;Código do Cliente;Status;Data proposta;Data de validade;Ref. produto;Quantidade;Preço Unitário;Desconto da linha;Descrição;Unidade',
    ];
    for (let i = 1; i <= QUOTES; i += 1) {
      const cust = ((i - 1) % CUSTOMERS) + 1;
      const sku = ((i - 1) % PRODUCTS) + 1;
      quotes.push(
        `PROP-${pad(i)};${customerName(cust)};CLI-${pad(cust)};${quoteStatus[i % 4]};${i % 2 ? '15/03/2024' : '2024-03-15'};${i % 2 ? '15/04/2024' : '2024-04-15'};SKU-${pad(sku)};${i % 3 === 0 ? '2,5' : '2'};${i % 2 ? '1.234,56' : '1234.56'};${i % 2 ? '10' : '10%'};Item ${pad(i)} ${i % 2 ? 'Aço' : 'Inox'};${i % 3 === 0 ? 'UN' : 'UN'}`,
      );
    }

    const orderStatus = ['1', '2', 'validada', 'entregue'];
    const orders = [
      'Ref. do pedido;Company name;Código do Cliente;Ref. da proposta;Status;Data de entrega;Ref. produto;Quantidade;Preço Unitário',
    ];
    for (let i = 1; i <= ORDERS; i += 1) {
      const cust = ((i - 1) % CUSTOMERS) + 1;
      const sku = ((i - 1) % PRODUCTS) + 1;
      orders.push(
        `PED-${pad(i)};${customerName(cust)};CLI-${pad(cust)};PROP-${pad(i)};${orderStatus[i % 4]};${i % 2 ? '20/04/2024' : '2024-04-20'};SKU-${pad(sku)};${i % 2 ? '3' : '1,5'};${i % 2 ? '99,90' : '99.9'}`,
      );
    }

    const invoices = [
      'ID da empresa;Company name;Código do Cliente;ID fatura;Ref. da fatura;Invoice date;Data de Vencimento;Total (sem imposto);Total;Total do ICMS;Pago completamente;Status da fatura',
    ];
    for (let i = 1; i <= INVOICES; i += 1) {
      const cust = ((i - 1) % CUSTOMERS) + 1;
      const paid = i % 2 ? '1' : '0';
      const status = i % 4 < 2 ? (i % 2 ? '1' : '2') : i % 2 ? 'Não pago' : 'Pago';
      invoices.push(
        `${cust};${customerName(cust)};CLI-${pad(cust)};${4000 + i};FAT-${pad(i)};${i % 2 ? '15/03/2024' : '2024-03-15'};${i % 2 ? '15/04/2024' : '2024-04-15'};1.000,00;${i % 2 ? '1.234,56' : '1234.56'};${i % 2 ? '0,00' : '0.00'};${paid};${status}`,
      );
    }

    const methods = ['PIX', 'Transferência', 'Boleto', 'Cartão de Crédito', 'Dinheiro', 'Cheque'];
    const payments = [
      'ID pagamento;Ref. do pagamento;ID fatura;Ref. da fatura;Valor Pagamento;Valor do pagamento distribuído na fatura;Date of payment;Forma de pagamento (etiqueta)',
    ];
    for (let i = 1; i <= PAYMENTS; i += 1) {
      payments.push(
        `${5000 + i};PG-${pad(i)};${4000 + i};FAT-${pad(i)};${i % 2 ? '550,00' : 'R$ 550,00'};${i % 2 ? '550,00' : '550.00'};${i % 2 ? '20/04/2024' : '2024-04-20'};${methods[i % methods.length]}`,
      );
    }

    const bills = [
      'Id;Ref. fatura fornecedor;Fornecedor;Invoice number;Invoice date;Data Vencimento;Total;Pago completamente;Status',
    ];
    for (let i = 1; i <= BILLS; i += 1) {
      const sup = ((i - 1) % SUPPLIERS) + 1;
      const status = i % 4 < 2 ? (i % 2 ? 'Não pago' : 'Pago') : i % 2 ? '1' : '2';
      bills.push(
        `${8000 + i};FF-${pad(i)};Fornecedor ${pad(sup)} Ltda;NF-${pad(i)};${i % 2 ? '10/03/2024' : '2024-03-10'};${i % 2 ? '10/04/2024' : '2024-04-10'};${i % 2 ? '1.234,56' : '1234.56'};${i % 2 ? '0' : '1'};${status}`,
      );
    }

    const tables: Partial<Record<EntityId, ReturnType<typeof parseCsv>>> = {
      customers: parseCsv(customers.join('\n')),
      contacts: parseCsv(contacts.join('\n')),
      products: parseCsv(products.join('\n')),
      stockBalances: parseCsv(stockBalances.join('\n')),
      suppliers: parseCsv(suppliers.join('\n')),
      quotes: parseCsv(quotes.join('\n')),
      orders: parseCsv(orders.join('\n')),
      invoices: parseCsv(invoices.join('\n')),
      payments: parseCsv(payments.join('\n')),
      supplierBills: parseCsv(bills.join('\n')),
    };
    const rowCount = Object.values(tables).reduce((sum, t) => sum + (t?.rows.length ?? 0), 0);
    return { tables, rowCount };
  }

  it('imports 1,000+ rows across all entities and is idempotent on a full re-import', async () => {
    const { tables, rowCount } = buildPack();
    expect(rowCount).toBe(1300);

    const plan1 = buildPlan({ preset: 'dolibarr', tables, refs: emptyRefBundle() });
    const expected = {
      customers: CUSTOMERS,
      contacts: CONTACTS,
      products: PRODUCTS,
      locations: 0,
      stockBalances: STOCKS,
      suppliers: SUPPLIERS,
      quotes: QUOTES,
      orders: ORDERS,
      invoices: INVOICES,
      payments: PAYMENTS,
      creditNotes: 0,
      supplierBills: BILLS,
    } as const;
    for (const entity of Object.keys(expected) as EntityId[]) {
      expect(plan1.stats[entity], entity).toMatchObject({ new: expected[entity], errors: 0 });
    }

    const io = makeIo();
    const res1 = await runImport(plan1, io.io, undefined, emptyRefBundle());
    expect(res1).toMatchObject({ created: 1300, updated: 0, skipped: 0, failed: 0 });
    expect(res1.errors).toEqual([]);
    expect(res1.items).toEqual({ created: PRODUCTS, updated: 0, skipped: 0, failed: 0 });
    expect(io.sales.size).toBe(CUSTOMERS + CONTACTS + PRODUCTS);
    expect(io.docs.size).toBe(QUOTES + ORDERS);
    expect(io.billing.size).toBe(CUSTOMERS + INVOICES + PAYMENTS);
    expect(io.suppliers.size).toBe(SUPPLIERS);
    expect(io.bills.size).toBe(BILLS);
    expect(io.stocks.size).toBe(STOCKS);
    expect(io.items.size).toBe(PRODUCTS);

    const refs = io.refs();
    const plan2 = buildPlan({ preset: 'dolibarr', tables, refs });
    for (const entity of Object.keys(expected) as EntityId[]) {
      expect(plan2.stats[entity], entity).toMatchObject({ new: 0, existing: expected[entity], errors: 0 });
    }
    const res2 = await runImport(plan2, io.io, undefined, refs);
    expect(res2.created).toBe(0);
    expect(res2.skipped).toBe(STOCKS);
    expect(res2.failed).toBe(0);
    expect(res2.updated).toBe(1300 - STOCKS);
    expect(res2.errors).toEqual([]);
    expect(res2.items).toMatchObject({ created: 0, updated: PRODUCTS, skipped: 0, failed: 0 });
    expect(io.sales.size).toBe(CUSTOMERS + CONTACTS + PRODUCTS);
    expect(io.docs.size).toBe(QUOTES + ORDERS);
    expect(io.billing.size).toBe(CUSTOMERS + INVOICES + PAYMENTS);
    expect(io.stocks.size).toBe(STOCKS);
    expect(io.items.size).toBe(PRODUCTS);
  });

  it('updates overlapping rows and creates only new ones on partial re-import', async () => {
    const refs = emptyRefBundle();
    for (let i = 1; i <= 3; i += 1) {
      refs.salesAccount[`dolibarr:customer:C${i}`] = `acc-${i}`;
      refs.billingClient[`dolibarr:customer:C${i}`] = `cli-${i}`;
      refs.salesProduct[`dolibarr:product:P${i}`] = `prod-${i}`;
      refs.billingInvoice[`dolibarr:invoice:I${i}`] = `inv-${i}`;
    }
    const customerLines = ['Id;Nome;Código de Cliente'];
    const productLines = ['Ref.;Label;Preço Unitário'];
    const invoiceLines = ['ID fatura;Ref. fatura;Código do Cliente;Total;Invoice date;Data Vencimento;Status'];
    for (let i = 1; i <= 5; i += 1) {
      customerLines.push(`C${i};Empresa ${i} Ltda;CLI-${i}`);
      productLines.push(`P${i};Produto ${i};${i % 2 ? '10,00' : '10.00'}`);
      invoiceLines.push(`I${i};FAT-${i};CLI-${i};100,00;15/03/2024;15/04/2024;1`);
    }
    const tables = {
      customers: parseCsv(customerLines.join('\n')),
      products: parseCsv(productLines.join('\n')),
      invoices: parseCsv(invoiceLines.join('\n')),
    };
    const plan = buildPlan({ preset: 'dolibarr', tables, refs });
    for (const entity of ['customers', 'products', 'invoices'] as const) {
      expect(plan.stats[entity], entity).toMatchObject({ new: 2, existing: 3, errors: 0 });
    }
    const io = makeIo({
      knownItems: ['dolibarr:product:P1', 'dolibarr:product:P2', 'dolibarr:product:P3'],
    });
    const res = await runImport(plan, io.io, undefined, refs);
    expect(res).toMatchObject({ created: 6, updated: 9, skipped: 0, failed: 0 });
    expect(res.items).toMatchObject({ created: 2, updated: 3, skipped: 0, failed: 0 });
    expect(io.sales.size).toBe(10);
    expect(io.billing.size).toBe(10);
    expect(io.items.size).toBe(5);
  });

  it('deduplicates identical and conflicting keys inside the same CSV', async () => {
    const customers = parseCsv(
      [
        'Id;Nome',
        '1;Primeira Ltda',
        '1;Primeira Ltda',
        '2;Segunda Ltda',
        '2;Segunda Alterada Ltda',
        '3;',
        '3;',
        '4;',
        '4;Quarta Ltda',
      ].join('\n'),
    );
    const plan = buildPlan({ preset: 'dolibarr', tables: { customers }, refs: emptyRefBundle() });
    expect(plan.stats.customers).toMatchObject({ new: 3, errors: 4 });
    expect(plan.rows.filter((r) => r.entity === 'customers')).toHaveLength(7);
    const errs = planErrors(plan);
    expect(errs.map((e) => e.line)).toEqual([5, 6, 7, 8]);
    expect(errs[0].text).toBe('Chave duplicada no arquivo');
    expect(errs.slice(1).every((e) => e.text.includes('Nome obrigatório'))).toBe(true);

    const io = makeIo();
    const res = await runImport(plan, io.io, undefined, emptyRefBundle());
    expect(res).toMatchObject({ created: 3, updated: 0, skipped: 4, failed: 0 });
    expect(res.errors.map((e) => e.line)).toEqual([5, 6, 7, 8]);
    expect(io.sales.size).toBe(3);
    expect([...io.sales.keys()].sort()).toEqual([
      'account:dolibarr:customer:1',
      'account:dolibarr:customer:2',
      'account:dolibarr:customer:4',
    ]);

    const refs = emptyRefBundle();
    refs.salesAccount['dolibarr:customer:CLI'] = 'acc';
    const quotes = parseCsv(
      'Ref. proposta;Company name;Código do Cliente;Status;Ref. produto;Quantidade\nQD;Cliente;CLI;0;SKU-A;1\nQD;Cliente;CLI;1;SKU-A;1\n',
    );
    const qPlan = buildPlan({ preset: 'dolibarr', tables: { quotes }, refs });
    expect(qPlan.stats.quotes).toMatchObject({ new: 0, errors: 1 });
    expect(qPlan.rows[0].messages.some((m) => /Chave duplicada com dados diferentes/.test(m.text))).toBe(true);
    const qIo = makeIo();
    const qRes = await runImport(qPlan, qIo.io, undefined, refs);
    expect(qRes).toMatchObject({ created: 0, updated: 0, skipped: 1, failed: 0 });
    expect(qIo.docs.size).toBe(0);
  });
});

describe('stress suite: malformed rows and partial failures', () => {
  function messyPack() {
    return {
      customers: parseCsv(
        [
          'Id;Nome;Código do Cliente;CNPJ/CPF;E-mail;Endereço;Município;Estado;CEP;País',
          '1;Comércio Válido Ltda;CLI-VALID;12.345.678/0001-90;ok@example.test;Rua A, 10;São Paulo;SP;01310-200;Brasil',
          '2;;CLI-SEM-NOME;;bad-email;;; ;',
          '3;Indústria Válida S/A;CLI-VALID2;98.765.432/0001-10;ind@example.test;Av B;Curitiba;PR;80010-000;BR',
          '4;Falha IO Ltda;CLI-FAIL;11.222.333/0001-44;fail@example.test;Rua C;Recife;PE;50010-000;BR',
        ].join('\n'),
      ),
      contacts: parseCsv(
        [
          'ID do contato;Sobrenome;Primeiro nome;Cargo;EMail;Phone;ID da empresa',
          'C1;Silva;Ana;Compras;ana@example.test;11999990000;1',
          'C2;Souza;Bruno;Compras;not-an-email;11999990001;1',
          'C3;Lima;Carla;Vendas;carla@example.test;;999',
        ].join('\n'),
      ),
      products: parseCsv(
        [
          'Id;Ref.;Label;Preço Unitário;Estoque Mínimo;Preço de custo',
          'P1;SKU-VALID-1;Produto Válido 1;R$ 1.234,56;5;R$ 900,00',
          'P2;;Produto Sem SKU;10,00;1;5,00',
          'P3;SKU-VALID-2;Produto Válido 2;0,00;0;',
          'P4;SKU-BAD-PRICE;Produto Preço Ruim;-1,00;1;5,00',
          'P5;SKU-BAD-COST;Produto Custo Ruim;10,00;1;abc',
          'P6;SKU-BAD-MIN;Produto Mínimo Ruim;10,00;-1;5,00',
        ].join('\n'),
      ),
      stockBalances: parseCsv(
        [
          'Ref.;SKU;Quantidade;Armazém;Custo;Motivo',
          'STK-VALID;SKU-VALID-1;12,5;WH-01;R$ 99,90;Inventário inicial',
          'STK-ZERO;SKU-VALID-1;0;WH-01;;Zero',
          'STK-NEG;SKU-VALID-1;-2;WH-01;;Negativo',
          'STK-MISSING;SKU-VALID-2;;WH-02;;Sem qty',
        ].join('\n'),
      ),
      suppliers: parseCsv(
        [
          'Id;Nome;Código do Fornecedor;CPF/CNPJ;E-mail;Status;Condições de pagamento',
          'S1;Fornecedor Válido Ltda;FOR-1;11.222.333/0001-44;f@example.test;Ativo;30 dias',
          'S2;;FOR-2;22.333.444/0001-55;forn-invalido@example.test;Ativo;30 dias',
          'S3;Fornecedor Status Ruim;FOR-3;33.444.555/0001-66;s3@example.test;Talvez;30 dias',
          'S4;Fornecedor Inativo;FOR-4;44.555.666/0001-77;s4@example.test;Inativo;15 dias',
        ].join('\n'),
      ),
      quotes: parseCsv(
        [
          'Ref. proposta;Company name;Código do Cliente;Status;Data proposta;Data de validade;Ref. produto;Quantidade;Preço Unitário;Desconto da linha;Descrição;Unidade',
          'Q-VALID;Comércio Válido Ltda;CLI-VALID;1;15/03/2024;15/04/2024;SKU-VALID-1;2;1.234,56;10;Item com 1/2" polegada;UN',
          'Q-BAD-CUST;Não Existe;CLI-SEM-NOME;1;15/03/2024;15/04/2024;SKU-VALID-1;1;10,00;;;',
          'Q-INCOMPLETE;Comércio Válido Ltda;CLI-VALID;1;15/03/2024;15/04/2024;SKU-VALID-1;;10,00;;;',
          'Q-BADDATE;Comércio Válido Ltda;CLI-VALID;1;15/03/2024 25:99;15/04/2024;SKU-VALID-1;1;10,00;;;',
          'Q-BADSTATUS;Comércio Válido Ltda;CLI-VALID;xyz;15/03/2024;15/04/2024;SKU-VALID-1;1;10,00;;;',
        ].join('\n'),
      ),
      orders: parseCsv(
        [
          'Ref. pedido;Company name;Código do Cliente;Ref. proposta;Status;Data de entrega;Ref. produto;Quantidade;Preço Unitário',
          'O-VALID;Comércio Válido Ltda;CLI-VALID;Q-VALID;1;2024-04-20;SKU-VALID-1;3;99,90',
          'O-BADQUOTE;Comércio Válido Ltda;CLI-VALID;Q-MISSING;1;2024-04-20;SKU-VALID-1;1;10,00',
          'O-BADCLIENT;Cliente Inexistente Ltda;CLI-SEM-NOME;Q-VALID;1;20/04/2024;SKU-VALID-1;1;10,00',
        ].join('\n'),
      ),
      invoices: parseCsv(
        [
          'ID da empresa;Company name;Código do Cliente;ID fatura;Ref. fatura;Invoice date;Data Vencimento;Total (sem imposto);Total;Total do ICMS;Pago completamente;Status da fatura',
          ';Comércio Válido Ltda;CLI-VALID;401;FAT-VALID;15/03/2024;15/04/2024;1.000,00;1.100,00;100,00;0;1',
          ';Cliente Inexistente Ltda;CLI-SEM-NOME;402;FAT-BADCLI;15/03/2024;15/04/2024;100,00;100,00;0,00;0;1',
          ';Comércio Válido Ltda;CLI-VALID;403;FAT-BADTOTAL;15/03/2024;15/04/2024;100,00;xx;0,00;0;1',
          ';Comércio Válido Ltda;CLI-VALID;404;FAT-ZERO;15/03/2024;15/04/2024;0,00;0,00;0,00;0;1',
          ';Comércio Válido Ltda;CLI-VALID;405;FAT-BADDATE;32/01/2024;15/04/2024;100,00;100,00;0,00;0;1',
          ';Comércio Válido Ltda;CLI-VALID;406;FAT-DRAFT;15/03/2024;15/04/2024;100,00;100,00;0,00;0;0',
        ].join('\n'),
      ),
      payments: parseCsv(
        [
          'ID pagamento;Ref. do pagamento;ID fatura;Ref. da fatura;Valor Pagamento;Valor do pagamento distribuído na fatura;Date of payment;Forma de pagamento (etiqueta)',
          '501;PG-VALID;401;FAT-VALID;550,00;550,00;20/04/2024;PIX',
          '502;PG-BADINV;403;FAT-BADTOTAL;100,00;100,00;20/04/2024;PIX',
          '503;PG-DRAFT;406;FAT-DRAFT;10,00;10,00;20/04/2024;PIX',
          '504;PG-ZERO;401;FAT-VALID;0,00;0,00;20/04/2024;PIX',
        ].join('\n'),
      ),
      supplierBills: parseCsv(
        [
          'Id;Ref. fatura fornecedor;Fornecedor;Invoice number;Invoice date;Data Vencimento;Total;Pago completamente;Status',
          'B-VALID;FF-1;Fornecedor Válido Ltda;NF-1;10/03/2024;10/04/2024;1.234,56;0;Não pago',
          'B-NODUE;FF-2;Fornecedor Válido Ltda;NF-2;10/03/2024;;50,00;0;Não pago',
          'B-NOSUP;FF-3;;NF-3;10/03/2024;10/04/2024;50,00;0;Não pago',
          'B-NEG;FF-4;Fornecedor Válido Ltda;NF-4;10/03/2024;10/04/2024;-1,00;0;Não pago',
          'B-PAID;FF-5;Fornecedor Válido Ltda;NF-5;2024-03-10;2024-04-10;R$ 99,90;1;Pago',
        ].join('\n'),
      ),
    };
  }

  it('reports row-level errors by file line while valid rows still process cleanly', async () => {
    const tables = messyPack();
    const plan = buildPlan({ preset: 'dolibarr', tables, refs: emptyRefBundle() });
    expect(plan.stats.customers).toMatchObject({ new: 3, errors: 1 });
    expect(plan.stats.contacts).toMatchObject({ new: 1, errors: 2 });
    expect(plan.stats.products).toMatchObject({ new: 2, errors: 4 });
    expect(plan.stats.stockBalances).toMatchObject({ new: 1, errors: 3 });
    expect(plan.stats.suppliers).toMatchObject({ new: 2, errors: 2 });
    expect(plan.stats.quotes).toMatchObject({ new: 1, errors: 4 });
    expect(plan.stats.orders).toMatchObject({ new: 1, errors: 2 });
    expect(plan.stats.invoices).toMatchObject({ new: 3, errors: 3, warnings: 1 });
    expect(plan.stats.payments).toMatchObject({ new: 1, errors: 3 });
    expect(plan.stats.supplierBills).toMatchObject({ new: 2, errors: 3 });

    const errs = planErrors(plan);
    expect(errs).toHaveLength(27);
    expect(errs.every((e) => e.text.length > 0 && e.line >= 2)).toBe(true);

    const quote = plan.rows.find((r) => r.entity === 'quotes' && r.externalRef.endsWith(':Q-VALID'));
    expect(quote?.classification).toBe('new');
    expect(quote?.payload?.lines).toEqual([
      {
        sku: 'SKU-VALID-1',
        qty: '2',
        unit_price_minor: '123456',
        discount_bp: '1000',
        description: 'Item com 1/2" polegada',
        uom: 'UN',
      },
    ]);
    const order = plan.rows.find((r) => r.entity === 'orders' && r.externalRef.endsWith(':O-VALID'));
    expect(order?.payload).toMatchObject({
      account_external_ref: 'dolibarr:customer:1',
      quote_external_ref: 'dolibarr:quote:Q-VALID',
      promised_date: '2024-04-20',
    });
    const invoice = plan.rows.find((r) => r.entity === 'invoices' && r.externalRef.endsWith(':401'));
    expect(invoice?.payload).toMatchObject({
      client_external_ref: 'dolibarr:customer:1',
      total_minor: 110000,
      dolibarr_status: 1,
      issued_at: '2024-03-15T00:00:00Z',
      due_at: '2024-04-15',
    });
    const payment = plan.rows.find((r) => r.entity === 'payments' && r.externalRef.includes(':501'));
    expect(payment?.payload).toMatchObject({
      invoice_external_ref: 'dolibarr:invoice:401',
      amount_minor: 55000,
      method: 'pix',
      paid_at: '2024-04-20T00:00:00Z',
    });
    const product = plan.rows.find((r) => r.entity === 'products' && r.externalRef.endsWith(':P1'));
    expect(product?.payload).toMatchObject({ list_price_minor: '123456', min_qty: 5, std_cost_minor: '90000' });
    const bill = plan.rows.find((r) => r.entity === 'supplierBills' && r.externalRef.endsWith(':B-VALID'));
    expect(bill?.payload).toMatchObject({
      amount_minor: 123456,
      issued_on: '2024-03-10',
      due_on: '2024-04-10',
      status: 'open',
    });

    const quoteErr = (code: string) =>
      plan.rows.find((r) => r.entity === 'quotes' && r.externalRef.endsWith(`:${code}`))?.messages.map((m) => m.text) ??
      [];
    expect(quoteErr('Q-BAD-CUST')).toContain('Cliente não encontrado');
    expect(quoteErr('Q-BADDATE').some((t) => /Data inválida/.test(t))).toBe(true);
    const orderBadClient = plan.rows.find(
      (r) => r.entity === 'orders' && r.externalRef.endsWith(':O-BADCLIENT'),
    );
    expect(orderBadClient?.messages.some((m) => /Cliente não encontrado/.test(m.text))).toBe(true);
    const paymentBadInv = plan.rows.find(
      (r) => r.entity === 'payments' && r.externalRef.includes(':502'),
    );
    expect(paymentBadInv?.messages.some((m) => /Fatura não encontrada/.test(m.text))).toBe(true);
    const paymentDraft = plan.rows.find((r) => r.entity === 'payments' && r.externalRef.includes(':503'));
    expect(paymentDraft?.messages.some((m) => /rascunho/i.test(m.text))).toBe(true);

    const io = makeIo({ failRefs: new Set(['dolibarr:customer:4']) });
    const res = await runImport(plan, io.io, undefined, emptyRefBundle());
    expect(res).toMatchObject({ created: 16, updated: 0, skipped: 27, failed: 1 });
    expect(res.errors).toHaveLength(28);
    expect(res.errors.some((e) => e.line < 2)).toBe(false);
    expect(res.errors.some((e) => e.entity === 'customers' && e.line === 5 && /falha simulada/.test(e.text))).toBe(
      true,
    );
    expect(io.sales.size).toBe(2 + 1 + 2);
    expect(io.billing.size).toBe(2 + 3 + 1);
    expect(io.docs.size).toBe(2);
    expect(io.stocks.size).toBe(1);
    expect(io.items.size).toBe(2);
    const exported = errorsToCsv(res.errors);
    expect(exported.split('\n')[0]).toBe('entity,line,external_ref,message');
    expect(exported).toContain('customers,5,dolibarr:customer:4');
  });
});
