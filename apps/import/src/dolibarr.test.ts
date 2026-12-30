/// <reference types="vite/client" />
import { describe, expect, it, vi } from 'vitest';
import {
  buildColumnMap,
  buildPlan,
  decodeCsv,
  detectDelimiterFromHeader,
  emptyRefBundle,
  errorsToCsv,
  planErrors,
  mapInvoiceStatus,
  mapSupplierActive,
  mapSupplierBillStatus,
  mapPayMethod,
  mapOrderStatus,
  mapQuoteStatus,
  mapRole,
  parseCountry,
  parseImportQty,
  parseCsv,
  parseDate,
  parseMoneyToMinor,
  makeExternalRef,
  importLocationCode,
  refBundleFromRows,
  runImport,
  type EntityId,
  type FieldId,
  type ImportIo,
  type RefBundle,
} from './dolibarr';
import { templateCsv } from './templates';

const fixtureRaw = import.meta.glob<string>('./fixtures/dolibarr/*.csv', {
  query: '?raw',
  import: 'default',
  eager: true,
});

function loadFixture(name: string, suffix: string): string {
  const numeric = suffix.replace(/\D/g, '') || '99';
  const raw = fixtureRaw[`./fixtures/dolibarr/${name}`];
  if (!raw) throw new Error(`missing fixture ${name}`);
  return raw.replace(/\{S\}/g, suffix).replace(/\{N\}/g, numeric);
}

function tablesEn(suffix: string) {
  return {
    customers: parseCsv(loadFixture('en-customers.csv', suffix)),
    contacts: parseCsv(loadFixture('en-contacts.csv', suffix)),
    products: parseCsv(loadFixture('en-products.csv', suffix)),
    invoices: parseCsv(loadFixture('en-invoices.csv', suffix)),
    payments: parseCsv(loadFixture('en-payments.csv', suffix)),
  };
}

function tablesPt(suffix: string) {
  return {
    customers: parseCsv(loadFixture('pt-customers.csv', suffix)),
    contacts: parseCsv(loadFixture('pt-contacts.csv', suffix)),
    products: parseCsv(loadFixture('pt-products.csv', suffix)),
    invoices: parseCsv(loadFixture('pt-invoices.csv', suffix)),
    payments: parseCsv(loadFixture('pt-payments.csv', suffix)),
  };
}

function tablesEdge(suffix: string) {
  return {
    customers: parseCsv(loadFixture('edge-customers.csv', suffix)),
    products: parseCsv(loadFixture('edge-products.csv', suffix)),
    invoices: parseCsv(loadFixture('edge-invoices.csv', suffix)),
  };
}

function tablesDb(suffix: string) {
  return {
    customers: parseCsv(loadFixture('db-customers.csv', suffix)),
    products: parseCsv(loadFixture('db-products.csv', suffix)),
  };
}

function refsFromSuccessfulPlan(plan: ReturnType<typeof buildPlan>): RefBundle {
  const refs = emptyRefBundle();
  for (const row of plan.rows) {
    if (row.classification === 'error' || !row.externalRef) continue;
    const id = `id-${row.externalRef}`;
    if (row.entity === 'customers') {
      refs.salesAccount[row.externalRef] = id;
      refs.billingClient[row.externalRef] = id;
    } else if (row.entity === 'products') {
      refs.salesProduct[row.externalRef] = id;
    } else if (row.entity === 'suppliers') {
      refs.inventorySupplier[row.externalRef] = id;
    } else if (row.entity === 'supplierBills') {
      refs.billingBill[row.externalRef] = id;
    }
  }
  return refs;
}

function assertUniqueColumnBindings(entity: EntityId, headers: string[]) {
  const map = buildColumnMap('dolibarr', entity, headers);
  const owner = new Map<string, FieldId[]>();
  for (const field of Object.keys(map) as FieldId[]) {
    const col = map[field];
    if (!col) continue;
    const list = owner.get(col) ?? [];
    list.push(field);
    owner.set(col, list);
  }
  for (const [col, fields] of owner) {
    if (fields.length > 1) {
      throw new Error(`${entity}: header "${col}" mapped to ${fields.join(' and ')}`);
    }
  }
}

const LEGACY_FIXTURE_TABLES: Array<Partial<Record<EntityId, ReturnType<typeof parseCsv>>>> = [
  tablesEn('fxen'),
  tablesPt('fxpt'),
  tablesEdge('edge'),
];

describe('parseCsv', () => {
  it('detects semicolon and strips BOM', () => {
    const t = '\uFEFFId;Nome\n1;Alpha';
    const p = parseCsv(t);
    expect(p.delimiter).toBe(';');
    expect(p.headers).toEqual(['Id', 'Nome']);
    expect(p.rows).toEqual([['1', 'Alpha']]);
  });

  it('handles quoted newlines and doubled quotes', () => {
    const t = 'a,b\n"line\nbreak","say ""hi"""';
    const p = parseCsv(t);
    expect(p.rows[0]).toEqual(['line\nbreak', 'say "hi"']);
  });

  it('maps EN comma headers', () => {
    const p = parseCsv('id,name,email\n9,Acme,a@b.test');
    const plan = buildPlan({
      preset: 'generic',
      tables: { customers: p },
      refs: emptyRefBundle(),
    });
    expect(plan.stats.customers.new).toBe(1);
    expect(plan.stats.customers.errors).toBe(0);
  });

  it('skips all-empty rows but keeps file line numbers', () => {
    const p = parseCsv('id;nome\n1;A\n\n\n2;B\n');
    expect(p.rows).toEqual([['1', 'A'], ['2', 'B']]);
    expect(p.rowLines).toEqual([2, 5]);
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: { customers: p },
      refs: emptyRefBundle(),
    });
    expect(plan.rows.map((r) => r.line)).toEqual([2, 5]);
  });

  it('returns header-only with no body rows', () => {
    const p = parseCsv('id;nome\n');
    expect(p.rows).toEqual([]);
    expect(p.rowLines).toEqual([]);
  });

  it('drops Excel sep= line (with optional BOM) and keeps file line numbers', () => {
    const p = parseCsv('\uFEFFsep=;\nId;Nome\n1;Alpha\n2;Beta\n');
    expect(p.delimiter).toBe(';');
    expect(p.headers).toEqual(['Id', 'Nome']);
    expect(p.rows).toEqual([['1', 'Alpha'], ['2', 'Beta']]);
    expect(p.rowLines).toEqual([3, 4]);
  });

  it('skips leading blank lines before the header', () => {
    const p = parseCsv('\n\nid;nome\n1;A\n');
    expect(p.headers).toEqual(['id', 'nome']);
    expect(p.rowLines).toEqual([4]);
  });

  it('parses CRLF BOM semicolon quoted multiline and trailing blanks', () => {
    const t = '\uFEFFsep=;\r\n\r\nId;Obs\r\n1;"a;b\nc"\r\n2;Ok\r\n\r\n';
    const p = parseCsv(t);
    expect(p.headers).toEqual(['Id', 'Obs']);
    expect(p.rows[0]).toEqual(['1', 'a;b\nc']);
    expect(p.rowLines).toEqual([4, 6]);
  });

  it('keeps line numbers after multiline cells, incl. unclosed quote', () => {
    const p = parseCsv('id;obs\n1;"a\nb"\n2;"open');
    expect(p.rowLines).toEqual([2, 4]);
    expect(p.unclosedQuoteLine).toBe(4);
  });
});

describe('parseCsv unclosed quote', () => {
  it('records unclosedQuoteLine on the opening line', () => {
    const p = parseCsv('a,b\n"open,rest');
    expect(p.unclosedQuoteLine).toBe(2);
    expect(p.rows).toEqual([['open,rest']]);
  });
});

describe('detectDelimiterFromHeader', () => {
  it('uses header only when body has more commas', () => {
    expect(detectDelimiterFromHeader('A;B;C')).toBe(';');
    const header = 'Id;Nome;Obs';
    const line = '1;Dois;"tem, virgula, aqui"';
    expect(detectDelimiterFromHeader(header)).toBe(';');
    const table = parseCsv(`${header}\n${line}`);
    expect(table.delimiter).toBe(';');
    expect(table.rows[0][2]).toBe('tem, virgula, aqui');
  });
});

describe('parseDate', () => {
  it('accepts ISO and BR dates', () => {
    expect(parseDate('2024-03-15')).toEqual({ ok: true, iso: '2024-03-15T00:00:00Z' });
    expect(parseDate('15/03/2024').ok).toBe(true);
    expect(parseDate('32/01/2024').ok).toBe(false);
  });

  it('converts trailing timezone offsets to UTC', () => {
    expect(parseDate('2024-12-31T10:00:00+03:00')).toEqual({ ok: true, iso: '2024-12-31T07:00:00Z' });
    expect(parseDate('2024-06-01T12:00:00-0500')).toEqual({ ok: true, iso: '2024-06-01T17:00:00Z' });
    expect(parseDate('2024-01-01T00:00:00Z')).toEqual({ ok: true, iso: '2024-01-01T00:00:00Z' });
  });
});

describe('parseMoneyToMinor', () => {
  it('parses BR and US decimals without float drift', () => {
    expect(parseMoneyToMinor('1.234,56')).toEqual({ ok: true, minor: 123456 });
    expect(parseMoneyToMinor('1,234.56')).toEqual({ ok: true, minor: 123456 });
    expect(parseMoneyToMinor('R$ 10,50')).toEqual({ ok: true, minor: 1050 });
  });

  it('treats single 3-digit group as thousands', () => {
    expect(parseMoneyToMinor('1.234')).toEqual({ ok: true, minor: 123400 });
    expect(parseMoneyToMinor('1,234')).toEqual({ ok: true, minor: 123400 });
  });

  it('rounds long Dolibarr fractional tails', () => {
    expect(parseMoneyToMinor('199.90000000')).toEqual({ ok: true, minor: 19990 });
  });

  it('rounds half up without floating point', () => {
    expect(parseMoneyToMinor('1.14500000')).toEqual({ ok: true, minor: 115 });
    expect(parseMoneyToMinor('0,145')).toEqual({ ok: true, minor: 15 });
    expect(parseMoneyToMinor('2.28500000')).toEqual({ ok: true, minor: 229 });
  });

  it('accepts signed and parenthetical amounts', () => {
    expect(parseMoneyToMinor('R$ -10,5')).toEqual({ ok: true, minor: -1050 });
    expect(parseMoneyToMinor('(10,00)')).toEqual({ ok: true, minor: -1000 });
  });

  it('rejects garbage that only looked valid after digit stripping', () => {
    for (const bad of ['1e3', '--5', '5-', '10,-']) {
      expect(parseMoneyToMinor(bad)).toEqual({ ok: false, reason: 'Valor inválido' });
    }
  });
});

describe('mapRole and mapPayMethod', () => {
  it('returns empty string when input is empty or unmapped', () => {
    expect(mapRole('')).toBe('');
    expect(mapRole('desconhecido')).toBe('');
    expect(mapRole('comprador')).toBe('buyer');
    expect(mapPayMethod('')).toBe('');
    expect(mapPayMethod('cheque')).toBe('other');
    expect(mapPayMethod('CHQ')).toBe('other');
    expect(mapPayMethod('VIR')).toBe('transfer');
    expect(mapPayMethod('CB')).toBe('card');
    expect(mapPayMethod('LIQ')).toBe('cash');
    expect(mapPayMethod('pix')).toBe('pix');
  });
});

describe('mapInvoiceStatus', () => {
  it('matches whole labels without substring false positives', () => {
    expect(mapInvoiceStatus('Não pago', '')).toEqual({ dolibarr_status: 1 });
    expect(mapInvoiceStatus('Unpaid', '')).toEqual({ dolibarr_status: 1 });
    expect(mapInvoiceStatus('Pago', '')).toEqual({ dolibarr_status: 2 });
    expect(mapInvoiceStatus('Paid', '')).toEqual({ dolibarr_status: 2 });
    expect(mapInvoiceStatus('Rascunho', '')).toEqual({ dolibarr_status: 0 });
  });

  it('errors on unknown labels', () => {
    expect(mapInvoiceStatus('Parcial', '').error).toMatch(/não reconhecido/i);
  });
});

describe('parseCountry', () => {
  it('maps Brazil names and accepts ISO-2', () => {
    expect(parseCountry('Brasil')).toEqual({ code: 'BR' });
    expect(parseCountry('pt')).toEqual({ code: 'PT' });
    expect(parseCountry('')).toEqual({ code: '' });
  });

  it('drops unknown with warning', () => {
    const r = parseCountry('United States');
    expect(r.code).toBe('');
    expect(r.warning).toMatch(/ignorado/i);
  });
});

describe('buildColumnMap legacy Date header', () => {
  it('maps Dolibarr Id;Ref;...;Date to issue_date and paid_date', () => {
    const invHeaders = ['Id', 'Ref', 'Total TTC', 'Socid', 'Status', 'Paye', 'Date'];
    const invMap = buildColumnMap('dolibarr', 'invoices', invHeaders);
    expect(invMap.issue_date).toBe('Date');
    const payHeaders = ['Id', 'Ref', 'Amount', 'Fk_facture', 'Date'];
    const payMap = buildColumnMap('dolibarr', 'payments', payHeaders);
    expect(payMap.paid_date).toBe('Date');
  });
});

describe('buildPlan', () => {
  it('warns on unlinked contact and errors on duplicate keys', () => {
    const customers = parseCsv('id;nome\n1;Cliente A');
    const contacts = parseCsv('id;nome;email\n1;Uma;a@x.test\n1;Outra;b@x.test');
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: { customers, contacts },
      refs: emptyRefBundle(),
    });
    expect(plan.stats.contacts.errors).toBeGreaterThanOrEqual(1);
    const orphan = parseCsv('id;nome;email\n2;Solta;s@x.test');
    const plan2 = buildPlan({
      preset: 'dolibarr',
      tables: { contacts: orphan },
      refs: emptyRefBundle(),
    });
    expect(plan2.rows[0].messages.some((m) => m.level === 'warning')).toBe(true);
  });

  it('respects manual column override', () => {
    const raw = parseCsv('foo,bar\nx,Empresa');
    const plan = buildPlan({
      preset: 'generic',
      tables: { customers: raw },
      overrides: { customers: { name: 'bar', id: 'foo' } },
      refs: emptyRefBundle(),
    });
    expect(plan.stats.customers.new).toBe(1);
  });

  it('rejects negative invoice totals', () => {
    const cust = parseCsv('id;nome\n10;Cliente');
    const inv = parseCsv('id;total;socid;status\n1;-100,00;10;1');
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: { customers: cust, invoices: inv },
      refs: emptyRefBundle(),
    });
    expect(plan.stats.invoices.errors).toBe(1);
  });

  it('does not default country to BR when empty', () => {
    const raw = parseCsv('id;nome\n1;Sem Pais');
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: { customers: raw },
      refs: emptyRefBundle(),
    });
    const row = plan.rows.find((r) => r.entity === 'customers');
    expect(row?.payload?.country).toBe('');
  });

  it('rejects negative product price and long product name', () => {
    const longName = 'n'.repeat(201);
    const prod = parseCsv(`id;label;price\n1;Ok;-1,00\n2;${longName};10,00`);
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: { products: prod },
      refs: emptyRefBundle(),
    });
    expect(plan.stats.products.errors).toBe(2);
    expect(plan.rows[0].messages.some((m) => /negativo/i.test(m.text))).toBe(true);
    expect(plan.rows[1].messages.some((m) => /200/.test(m.text))).toBe(true);
  });

  it('rejects negative min_qty and invalid product cost', () => {
    const prod = parseCsv(
      'ref;label;seuil_stock_alerte;pmp\nA;Um;-1;10,00\nB;Dois;2;foo\nC;Tres;1;5,00',
    );
    const plan = buildPlan({ preset: 'dolibarr', tables: { products: prod }, refs: emptyRefBundle() });
    expect(plan.stats.products.errors).toBe(2);
    expect(
      plan.rows.find((r) => r.externalRef.endsWith(':A'))?.messages.some((m) => /mínimo negativo/i.test(m.text)),
    ).toBe(true);
    expect(plan.rows.find((r) => r.externalRef.endsWith(':B'))?.messages.some((m) => /inválido/i.test(m.text))).toBe(
      true,
    );
    expect(plan.rows.find((r) => r.externalRef.endsWith(':C'))?.classification).toBe('new');
  });

  it('rejects external_ref longer than 200 characters', () => {
    const stable = `x${'0'.repeat(200)}`;
    const raw = parseCsv(`id;nome\n${stable};Empresa`);
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: { customers: raw },
      refs: emptyRefBundle(),
    });
    expect(plan.stats.customers.errors).toBe(1);
    expect(plan.rows[0].messages.some((m) => /external_ref/.test(m.text))).toBe(true);
  });

  it('keeps explicit full name when generic CSV maps name apart from first/last', () => {
    const customers = parseCsv('id,name\n1,Acme');
    const contacts = parseCsv('id,name,first_name,last_name,email\n9,Dr. Jane Doe,Jane,Doe,j@x.test');
    const plan = buildPlan({
      preset: 'generic',
      tables: { customers, contacts },
      refs: emptyRefBundle(),
    });
    const row = plan.rows.find((r) => r.entity === 'contacts');
    expect(row?.payload?.full_name).toBe('Dr. Jane Doe');
    const dolPlan = buildPlan({
      preset: 'dolibarr',
      tables: { contacts: parseCsv('Contact Id,Last name,First name,EMail\n1,Last,First,a@b.test') },
      refs: emptyRefBundle(),
    });
    expect(dolPlan.rows[0].payload?.full_name).toBe('First Last');
  });

  it('composes payment stable key from ref when id missing on distributed amount rows', () => {
    const customers = parseCsv('id;nome\n1;Cliente');
    const inv = parseCsv('id;total;socid;status;date\n99;100,00;1;1;2020-01-01');
    const pay = parseCsv(
      'Payment ref.;Invoice ref.;Payment amount distributed on invoice;Date of payment\nPY-REF;INV-99;50,00;2020-01-15',
    );
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: { customers, invoices: inv, payments: pay },
      refs: emptyRefBundle(),
    });
    const row = plan.rows.find((r) => r.entity === 'payments');
    expect(row?.externalRef).toBe('dolibarr:payment:PY-REF:INV-99');
  });

  it('does not skip payment rows when amount column is unmapped', () => {
    const pay = parseCsv('foo,bar,baz\njunk,,,\n');
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: { payments: pay },
      refs: emptyRefBundle(),
    });
    expect(plan.rows.filter((r) => r.entity === 'payments')).toHaveLength(1);
    expect(plan.stats.payments.errors).toBeGreaterThanOrEqual(1);
  });

  it('maps Dolibarr Closing date header to close_date', () => {
    const map = buildColumnMap('dolibarr', 'invoices', ['Invoice ref.', 'Closing date', 'Total inc. tax']);
    expect(map.close_date).toBe('Closing date');
  });

  it('surfaces unclosed quote via planErrors with the quote line', () => {
    const table = parseCsv('id;nome\n1;"x');
    const plan = buildPlan({ preset: 'dolibarr', tables: { customers: table }, refs: emptyRefBundle() });
    expect(plan.stats.customers.errors).toBeGreaterThanOrEqual(1);
    const errs = planErrors(plan);
    const quoteErr = errs.find((e) => /Aspas não fechadas/i.test(e.text));
    expect(quoteErr?.line).toBe(2);
  });

  it('rejects invalid customer and contact emails', () => {
    const customers = parseCsv('id;nome;email\n1;Co;not-an-email');
    const contacts = parseCsv('id;nome;email\n2;C;c@');
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: { customers, contacts },
      refs: emptyRefBundle(),
    });
    expect(plan.rows.some((r) => r.messages.some((m) => m.text === 'E-mail inválido'))).toBe(true);
  });

  it('errors each row when name header is missing (generic)', () => {
    const p = parseCsv('id,email\n1,a@b.test\n2,x@y.test');
    const plan = buildPlan({ preset: 'generic', tables: { customers: p }, refs: emptyRefBundle() });
    const bad = plan.rows.filter((r) => r.entity === 'customers' && r.classification === 'error');
    expect(bad).toHaveLength(2);
    expect(bad.map((r) => r.line)).toEqual([2, 3]);
    expect(bad.every((r) => r.messages.some((m) => /obrigatório/i.test(m.text)))).toBe(true);
  });

  it('reports bad invoice money and dates by file line', () => {
    const cust = parseCsv('id;nome\n1;Cliente');
    const inv = parseCsv('id;total;socid;status;date;data vencimento\n1;xyz;1;1;99/99/9999;15/03/2024');
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: { customers: cust, invoices: inv },
      refs: emptyRefBundle(),
    });
    const row = plan.rows.find((r) => r.entity === 'invoices');
    expect(row?.line).toBe(2);
    expect(row?.messages.some((m) => /inválido/i.test(m.text))).toBe(true);
  });

  it('sends empty role and payment method in payload when unmapped', () => {
    const customers = parseCsv('id;nome\n1;Cliente');
    const contacts = parseCsv('id;nome;email;socid\n1;C;c@t.test;1');
    const inv = parseCsv('id;total;socid;status;date\n1;100,00;1;1;2020-01-01');
    const pay = parseCsv('id;fk_facture;amount;mode;date\n1;1;100,00;desconhecido;2020-01-15');
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: { customers, contacts, invoices: inv, payments: pay },
      refs: emptyRefBundle(),
    });
    const contact = plan.rows.find((r) => r.entity === 'contacts');
    const payment = plan.rows.find((r) => r.entity === 'payments');
    expect(contact?.payload?.role).toBe('');
    expect(payment?.payload?.method).toBe('');
  });
});

describe('runImport', () => {
  it('imports inventory items before sales.upsert_product_v1', async () => {
    const calls: string[] = [];
    const io: ImportIo = {
      action: vi.fn(async (id) => {
        calls.push(id);
        return { row_count: 1 };
      }),
      query: vi.fn(async (id) => {
        if (id === 'item_import_lookup') {
          return { rows: [{ imported: 1, updated: 0, skipped: 0, errors: [] }] };
        }
        return { rows: [] };
      }),
    };
    const products = parseCsv('Id;Ref.;Label;Type\n1;SKU-X;Prod;0');
    const plan = buildPlan({ preset: 'dolibarr', tables: { products }, refs: emptyRefBundle() });
    await runImport(plan, io, undefined, emptyRefBundle());
    const inv = calls.indexOf('inventory.import_items_v1');
    const sales = calls.indexOf('sales.upsert_product_v1');
    expect(inv).toBeGreaterThanOrEqual(0);
    expect(sales).toBeGreaterThan(inv);
  });

  it('runs entities in order with fake io', async () => {
    const calls: string[] = [];
    const io: ImportIo = {
      action: vi.fn(async (id) => {
        calls.push(id);
        return { row_count: 1 };
      }),
      query: vi.fn(async (id) => {
        if (id === 'sales_ref_lookup') {
          return {
            rows: [{ kind: 'account', external_ref: 'dolibarr:customer:1', id: 'a1' }],
          };
        }
        if (id === 'billing_ref_lookup') return { rows: [] };
        return { rows: [] };
      }),
    };
    const customers = parseCsv('id;nome\n1;Cliente');
    const plan = buildPlan({ preset: 'dolibarr', tables: { customers }, refs: emptyRefBundle() });
    const res = await runImport(plan, io, undefined, emptyRefBundle());
    expect(calls[0]).toBe('sales.upsert_account_v1');
    expect(calls[1]).toBe('billing.upsert_client_v1');
    expect(res.failed).toBe(0);
    expect(res.skipped).toBe(0);
  });

  it('treats SQL NULL export literal as empty optional fields', () => {
    const customers = parseCsv(
      'Id;Name;Nome alternativo;Endereço;CEP;Município;Estado/Província;Country;Código do país;Phone;E-mail;ID profissional 1\n' +
        '1;Alder NULL Co;Conta 001;Rua 1;10000;Lyon;NULL;NULL;NULL;+3311;x@y.test;E2E001',
    );
    const plan = buildPlan({ preset: 'dolibarr', tables: { customers }, refs: emptyRefBundle() });
    expect(plan.rows[0].classification).not.toBe('error');
    expect(plan.rows[0].payload?.region).toBe('');
    expect(plan.rows[0].payload?.country).toBe('');
  });

  it('includes preview errors in result as skipped', async () => {
    const io: ImportIo = {
      action: vi.fn(async () => ({ row_count: 0 })),
      query: vi.fn(async () => ({ rows: [] })),
    };
    const bad = parseCsv('id;nome\n1;');
    const plan = buildPlan({ preset: 'dolibarr', tables: { customers: bad }, refs: emptyRefBundle() });
    const res = await runImport(plan, io, undefined, emptyRefBundle());
    expect(res.skipped).toBe(1);
    expect(res.errors).toHaveLength(1);
    expect(res.errors[0].line).toBe(2);
    expect(io.action).not.toHaveBeenCalled();
  });

  it('imports products via inventory.import_items_v1 with chunking and itemMode', async () => {
    const importActions: { import_id: string; rows: unknown[]; mode: string }[] = [];
    const io: ImportIo = {
      action: vi.fn(async (id, args) => {
        if (id === 'inventory.import_items_v1') {
          importActions.push({
            import_id: String(args.import_id),
            rows: args.rows as unknown[],
            mode: String(args.mode),
          });
          return { row_count: 1 };
        }
        if (id === 'sales.upsert_product_v1') return { row_count: 1 };
        return { row_count: 1 };
      }),
      query: vi.fn(async (id, args) => {
        if (id === 'item_import_lookup') {
          const importId = String(args?.import_id ?? '');
          const batch = importActions.find((a) => a.import_id === importId);
          const n = batch?.rows.length ?? 0;
          return {
            rows: [
              {
                imported: n,
                updated: 0,
                skipped: 0,
                errors: [{ row: 3, message: 'SKU obrigatório' }],
              },
            ],
          };
        }
        return { rows: [] };
      }),
    };
    const lines = ['ref;label'];
    for (let i = 1; i <= 501; i += 1) lines.push(`P${i};Item ${i}`);
    const products = parseCsv(lines.join('\n'));
    const plan = buildPlan({ preset: 'dolibarr', tables: { products }, refs: emptyRefBundle() });
    const res = await runImport(plan, io, undefined, emptyRefBundle(), { itemMode: 'skip' });
    expect(io.action).not.toHaveBeenCalledWith('inventory.ensure_item_v1', expect.anything());
    const invCalls = importActions;
    expect(invCalls).toHaveLength(2);
    expect(invCalls[0].rows).toHaveLength(500);
    expect(invCalls[1].rows).toHaveLength(1);
    expect(invCalls[0].mode).toBe('skip');
    expect(res.items.created).toBe(501);
    expect(res.items.failed).toBe(2);
    expect(res.errors.filter((e) => e.text.startsWith('Estoque: '))).toHaveLength(2);
    expect(res.errors.some((e) => e.entity === 'products' && e.line === 3)).toBe(true);
  });

  it('counts only the failed chunk when a later inventory chunk fails, and sends uom only when provided', async () => {
    let inv = 0;
    const sent: Record<string, unknown>[][] = [];
    const io: ImportIo = {
      action: vi.fn(async (id, args) => {
        if (id === 'inventory.import_items_v1') {
          inv += 1;
          if (inv === 2) throw new Error('boom');
          sent.push(args.rows as Record<string, unknown>[]);
        }
        return { row_count: 1 };
      }),
      query: vi.fn(async () => ({ rows: [{ imported: 500, updated: 0, skipped: 0, errors: [] }] })),
    };
    const lines = ['ref;label'];
    for (let i = 1; i <= 501; i += 1) lines.push(`P${i};Item ${i}`);
    const plan = buildPlan({ preset: 'dolibarr', tables: { products: parseCsv(lines.join('\n')) }, refs: emptyRefBundle() });
    const res = await runImport(plan, io, undefined, emptyRefBundle());
    expect(res.items.created).toBe(500);
    expect(res.items.failed).toBe(1);
    expect(sent[0][0]).not.toHaveProperty('uom');
  });
});

describe('errorsToCsv', () => {
  it('neutralizes formula injection', () => {
    const csv = errorsToCsv([{ entity: 'customers', line: 2, externalRef: 'x', text: '=1+1' }]);
    expect(csv).toContain("'=1+1");
  });

  it('neutralizes tab-prefixed and at-prefixed cells', () => {
    const csv = errorsToCsv([
      { entity: 'customers', line: 2, externalRef: '\tref', text: '@cmd' },
      { entity: 'customers', line: 3, externalRef: 'ok', text: 'line\rbreak' },
    ]);
    expect(csv).toContain("'\tref");
    expect(csv).toContain("'@cmd");
    expect(csv).toMatch(/"line\rbreak"/);
  });
});

describe('planErrors', () => {
  it('returns line and joined text for error rows', () => {
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: { customers: parseCsv('id;nome\n1;') },
      refs: emptyRefBundle(),
    });
    const errs = planErrors(plan);
    expect(errs).toHaveLength(1);
    expect(errs[0].line).toBe(2);
    expect(errs[0].text).toMatch(/obrigatório/i);
  });
});

const TEMPLATE_ENTITIES = [
  'customers',
  'contacts',
  'products',
  'locations',
  'stockBalances',
  'suppliers',
  'quotes',
  'orders',
  'invoices',
  'payments',
  'creditNotes',
  'supplierBills',
] as const;

describe('templateCsv', () => {
  it('parses each entity template with one body row', () => {
    for (const entity of TEMPLATE_ENTITIES) {
      const table = parseCsv(templateCsv(entity));
      const expectedRows = entity === 'quotes' ? 2 : 1;
      expect(table.rows.length).toBe(expectedRows);
    }
  });

  it('round-trips template bytes with BOM prefix', () => {
    for (const entity of TEMPLATE_ENTITIES) {
      const table = parseCsv(`\uFEFF${templateCsv(entity)}`);
      const expectedRows = entity === 'quotes' ? 2 : 1;
      expect(table.rows.length).toBe(expectedRows);
    }
  });

  it('builds a clean dolibarr plan from all templates together', () => {
    const tables = Object.fromEntries(TEMPLATE_ENTITIES.map((e) => [e, parseCsv(templateCsv(e))]));
    const plan = buildPlan({ preset: 'dolibarr', tables, refs: emptyRefBundle() });
    expect(plan.rows.filter((r) => r.classification === 'error')).toHaveLength(0);
  });
});

describe('decodeCsv', () => {
  it('decodes UTF-8 and falls back to windows-1252 for latin1', () => {
    const utf8 = new TextEncoder().encode('ação');
    expect(decodeCsv(utf8.buffer)).toBe('ação');
    const latin1 = new Uint8Array([0xe7, 0xe3, 0x6f]);
    expect(decodeCsv(latin1.buffer)).toBe('ção');
  });
});

describe('Dolibarr export fixtures (EN)', () => {
  const S = 'fxen';

  it('maps real Export-tool headers and drops trailing empty header', () => {
    const t = tablesEn(S);
    expect(t.customers.headers[t.customers.headers.length - 1]).toBe('');
    const map = buildColumnMap('dolibarr', 'customers', t.customers.headers);
    expect(map.code).toBe('Customer Code');
    expect(map.country).toBe('Country code');
    expect(map.tax_id).toBe('Professional ID 1');
    const contactMap = buildColumnMap('dolibarr', 'contacts', t.contacts.headers);
    expect(contactMap.id).toBe('Contact Id');
    expect(contactMap.name).toBeNull();
    expect(contactMap.account_id).toBe('Company Id');
    expect(contactMap.phone).toBe('Phone');
    expect(contactMap.job_title).toBe('Job position');
    const productMap = buildColumnMap('dolibarr', 'products', t.products.headers);
    expect(productMap.sku).toBe('Ref.');
    expect(productMap.name).toBe('Label');
    expect(productMap.price).toBe('Unit price (excl.)');
    expect(productMap.category).toBe('Category');
    expect(productMap.min_qty).toBe('Stock alert limit');
    expect(productMap.cost).toBe('PMP');
    const payMap = buildColumnMap('dolibarr', 'payments', t.payments.headers);
    expect(payMap.amount).toBe('Payment amount distributed on invoice');
    expect(payMap.paid_date).toBe('Date of payment');
    expect(payMap.method).toBe('Payment method (label)');
  });

  it('builds plan with duplicates, skips and errors', () => {
    const plan = buildPlan({ preset: 'dolibarr', tables: tablesEn(S), refs: emptyRefBundle() });
    expect(plan.stats.customers.new).toBe(3);
    expect(plan.stats.customers.errors).toBe(1);
    expect(plan.stats.products.new).toBe(1);
    expect(plan.stats.products.errors).toBe(1);
    expect(plan.stats.invoices.new).toBe(5);
    expect(plan.stats.invoices.errors).toBe(3);
    const invRows = plan.rows.filter((r) => r.entity === 'invoices' && r.classification !== 'error');
    expect(invRows).toHaveLength(5);
    expect(plan.stats.payments.new).toBe(4);
    const contact = plan.rows.find((r) => r.entity === 'contacts');
    expect(contact?.payload?.full_name).toBe('First Last');
    const gama = plan.rows.find((r) => r.entity === 'customers' && r.externalRef.endsWith(`:12${S}`));
    expect(gama?.payload?.line1).toBe('Rua C literal');
    const prod = plan.rows.find((r) => r.entity === 'products' && r.classification === 'new');
    expect(prod?.payload?.list_price_minor).toBe('123456');
    expect(prod?.payload?.category).toBe('Hardware');
    expect(prod?.payload?.min_qty).toBe(5);
    expect(prod?.payload?.std_cost_minor).toBe('9950');
    const split = plan.rows.filter((r) => r.entity === 'payments' && String(r.externalRef).includes(`502${S}:`));
    expect(split).toHaveLength(2);
    expect(plan.rows.some((r) => r.messages.some((m) => /duplicada/i.test(m.text)))).toBe(true);
  });
});

describe('Dolibarr edge fixtures', () => {
  const S = 'edge';

  it('classifies duplicate keys and tolerates empty optional cells', () => {
    const plan = buildPlan({ preset: 'dolibarr', tables: tablesEdge(S), refs: emptyRefBundle() });
    expect(plan.stats.customers.new).toBe(2);
    expect(plan.stats.customers.errors).toBe(1);
    expect(plan.rows.filter((r) => r.entity === 'customers')).toHaveLength(3);
    const norte = plan.rows.find((r) => r.entity === 'customers' && r.externalRef.endsWith(':50' + S));
    expect(norte?.payload?.city).toBe('');
    expect(norte?.payload?.phone).toBe('');
    expect(plan.rows.some((r) => r.messages.some((m) => /duplicada/i.test(m.text)))).toBe(true);
    const prodReal = plan.rows.find((r) => r.entity === 'products' && r.externalRef.endsWith(':601' + S));
    expect(prodReal?.payload?.list_price_minor).toBe('9990');
    expect(buildColumnMap('dolibarr', 'invoices', tablesEdge(S).invoices.headers).due_date).toBeNull();
  });

  it('decodes latin1 export bytes for accented customer names in plan', () => {
    const ascii = new TextEncoder().encode('Id;Nome;Codigo de Cliente\n99;');
    const nameLatin1 = new Uint8Array([
      0x41, 0x63, 0x65, 0x6e, 0x74, 0x75, 0x61, 0xe7, 0xe3, 0x6f, 0x20, 0x4c, 0x74, 0x64, 0x61,
    ]);
    const tail = new TextEncoder().encode(';LT-X\n');
    const latin1 = new Uint8Array(ascii.length + nameLatin1.length + tail.length);
    latin1.set(ascii, 0);
    latin1.set(nameLatin1, ascii.length);
    latin1.set(tail, ascii.length + nameLatin1.length);
    const table = parseCsv(decodeCsv(latin1.buffer));
    const plan = buildPlan({ preset: 'dolibarr', tables: { customers: table }, refs: emptyRefBundle() });
    expect(plan.stats.customers.new).toBe(1);
    expect(plan.rows[0].payload?.legal_name).toBe('Acentuação Ltda');
  });

  it('re-import is idempotent (second run updates, does not create)', async () => {
    const salesRows: Record<string, unknown>[] = [];
    const billingRows: Record<string, unknown>[] = [];
    const io: ImportIo = {
      action: vi.fn(async (id, args) => {
        const ref = String(args.external_ref ?? '');
        if (id === 'sales.upsert_account_v1') {
          salesRows.push({ kind: 'account', external_ref: ref, id: `sa-${ref}` });
        } else if (id === 'billing.upsert_client_v1') {
          billingRows.push({ entity: 'client', external_ref: ref, id: `bc-${ref}` });
        }
        return { row_count: 1 };
      }),
      query: vi.fn(async (id, args) => {
        if (id === 'sales_ref_lookup') {
          const ref = String(args?.external_ref ?? '');
          const hit = salesRows.find((r) => r.external_ref === ref);
          return hit ? { rows: [{ kind: 'account', id: hit.id, external_ref: ref }] } : { rows: [] };
        }
        return { rows: [] };
      }),
    };
    const tables = { customers: tablesEdge(S).customers };
    const plan1 = buildPlan({ preset: 'dolibarr', tables, refs: emptyRefBundle() });
    const res1 = await runImport(plan1, io, undefined, emptyRefBundle());
    expect(res1.created).toBeGreaterThan(0);
    expect(res1.updated).toBe(0);
    const refs = refBundleFromRows(salesRows, billingRows);
    const plan2 = buildPlan({ preset: 'dolibarr', tables, refs });
    expect(plan2.stats.customers.new).toBe(0);
    expect(plan2.stats.customers.existing).toBe(2);
    const res2 = await runImport(plan2, io, undefined, refs);
    expect(res2.created).toBe(0);
    expect(res2.updated).toBeGreaterThan(0);
    expect(new Set(salesRows.map((r) => r.external_ref)).size).toBe(2);
  });
});

describe('Dolibarr DB-style fixtures (snake_case / PT-FR)', () => {
  const S = 'dbfx';

  it('does not alias-map one DB header to two customer/contact fields on legacy exports', () => {
    const entities: EntityId[] = ['customers', 'contacts'];
    for (const tables of LEGACY_FIXTURE_TABLES) {
      for (const entity of entities) {
        const table = tables[entity];
        if (!table?.headers.length) continue;
        assertUniqueColumnBindings(entity, table.headers);
      }
    }
    assertUniqueColumnBindings('customers', tablesDb('probe').customers.headers);
  });

  it('auto-maps snake_case Dolibarr headers with BOM and semicolon', () => {
    const t = tablesDb(S);
    expect(t.customers.delimiter).toBe(';');
    expect(t.customers.headers[0]).toBe('code_client');
    const cm = buildColumnMap('dolibarr', 'customers', t.customers.headers);
    expect(cm.code).toBe('code_client');
    expect(cm.name).toBe('nom');
    expect(cm.trade_name).toBe('name_alias');
    expect(cm.tax_id).toBe('siren');
    expect(cm.city).toBe('ville');
    expect(cm.postal_code).toBe('cp');
    expect(cm.phone).toBe('phone_pro');
    expect(cm.line1).toBe('adresse');
    expect(cm.country).toBe('pays');
    expect(cm.region).toBe('state_code');
    const pm = buildColumnMap('dolibarr', 'products', t.products.headers);
    expect(pm.sku).toBe('ref');
    expect(pm.name).toBe('label');
    expect(pm.price).toBe('prix');
  });

  it('plans good rows with BR money, reports bad rows by line, and re-plan is idempotent', () => {
    const tables = tablesDb(S);
    const plan1 = buildPlan({ preset: 'dolibarr', tables, refs: emptyRefBundle() });
    expect(plan1.stats.customers.new).toBe(2);
    expect(plan1.stats.customers.errors).toBe(1);
    expect(plan1.stats.products.new).toBe(1);
    expect(plan1.stats.products.errors).toBe(2);

    const sul = plan1.rows.find(
      (r) => r.entity === 'customers' && r.externalRef.endsWith(`:DB01${S}`),
    );
    expect(sul?.line).toBe(2);
    expect(sul?.payload?.legal_name).toBe(`Distribuidora Sul ${S}`);
    expect(sul?.payload?.line1).toMatch(/Rua XV/);
    expect(sul?.payload?.postal_code).toBe('80010-000');

    const badCust = plan1.rows.find(
      (r) => r.entity === 'customers' && r.classification === 'error',
    );
    expect(badCust?.line).toBeGreaterThan(2);
    expect(badCust?.messages.some((m) => /obrigatório/i.test(m.text))).toBe(true);

    const prodOk = plan1.rows.find(
      (r) => r.entity === 'products' && r.externalRef.endsWith(`:PDB1${S}`),
    );
    expect(prodOk?.payload?.list_price_minor).toBe('123456');

    const badPrice = plan1.rows.find(
      (r) => r.entity === 'products' && r.externalRef.endsWith(`:PDB2${S}`),
    );
    expect(badPrice?.classification).toBe('error');
    expect(badPrice?.messages.some((m) => /inválido/i.test(m.text))).toBe(true);

    const badName = plan1.rows.find(
      (r) => r.entity === 'products' && r.externalRef.endsWith(`:PDB3${S}`),
    );
    expect(badName?.messages.some((m) => /Nome obrigatório/i.test(m.text))).toBe(true);

    const errs = planErrors(plan1);
    expect(errs.filter((e) => e.entity === 'customers')).toHaveLength(1);
    expect(errs.filter((e) => e.entity === 'products')).toHaveLength(2);

    const refs = refsFromSuccessfulPlan(plan1);
    const plan2 = buildPlan({ preset: 'dolibarr', tables, refs });
    expect(plan2.stats.customers.new).toBe(0);
    expect(plan2.stats.customers.existing).toBe(2);
    expect(plan2.stats.products.new).toBe(0);
    expect(plan2.stats.products.existing).toBe(1);
    expect(plan2.rows.filter((r) => r.messages.some((m) => /duplicada/i.test(m.text)))).toHaveLength(0);
  });
});

describe('Dolibarr export fixtures (PT-BR)', () => {
  const S = 'fxpt';

  it('parses semicolon, BR money and dates', () => {
    const t = tablesPt(S);
    expect(t.customers.delimiter).toBe(';');
    const contactMap = buildColumnMap('dolibarr', 'contacts', t.contacts.headers);
    expect(contactMap.id).toBe('ID do contato');
    expect(contactMap.account_id).toBe('ID da empresa');
    expect(contactMap.phone).toBe('Phone');
    expect(contactMap.job_title).toBe('Cargo');
    const productMap = buildColumnMap('dolibarr', 'products', t.products.headers);
    expect(productMap.sku).toBe('Ref.');
    expect(productMap.name).toBe('Label');
    expect(productMap.price).toBe('Preço Unit. (liq.)');
    expect(productMap.category).toBe('Categoria');
    expect(productMap.min_qty).toBe('Limite para alerta de estoque');
    expect(productMap.cost).toBe('Preço de custo');
    const payMap = buildColumnMap('dolibarr', 'payments', t.payments.headers);
    expect(payMap.amount).toBe('Valor do pagamento distribuído na fatura');
    expect(payMap.paid_date).toBe('Date of payment');
    expect(payMap.method).toBe('Forma de pagamento (etiqueta)');
    const plan = buildPlan({ preset: 'dolibarr', tables: t, refs: emptyRefBundle() });
    expect(plan.stats.customers.new).toBe(2);
    expect(plan.stats.products.new).toBe(1);
    const prod = plan.rows.find((r) => r.entity === 'products');
    expect(prod?.payload?.list_price_minor).toBe('123456');
    expect(prod?.payload?.category).toBe('Ferragens');
    expect(prod?.payload?.min_qty).toBe(3);
    expect(prod?.payload?.std_cost_minor).toBe('9950');
    const inv = plan.rows.find((r) => r.entity === 'invoices' && r.externalRef.endsWith(`:302${S}`));
    expect(inv?.payload?.total_minor).toBe(55000);
    expect(inv?.payload?.issued_at).toMatch(/^2024-01-12/);
    const pay = plan.rows.find((r) => r.entity === 'payments');
    expect(pay?.payload?.method).toBe('transfer');
  });
});
describe('suppliers and supplier bills', () => {
  const supplierCsv = (extra = '') =>
    parseCsv(
      [
        'Id;Nome;Código de fornecedor;E-mail;ID profissional 1;Estado;Condições de pagamento',
        `sp1;Fornecedor Alfa Ltda;FOR-ALF;compras@fornecedor-alfa.example;12.345.678/0001-90;Ativo;30 dias`,
        extra,
      ]
        .filter(Boolean)
        .join('\n'),
    );

  const billCsv = (extra = '') =>
    parseCsv(
      [
        'Id;Ref. fatura fornecedor;Fornecedor;Invoice number;Invoice date;Data Vencimento;Total;Pago completamente;Status',
        `sb1;FF-001;Fornecedor Alfa Ltda;NF-889;10/03/2024;10/04/2024;1.234,56;0;Não pago`,
        extra,
      ]
        .filter(Boolean)
        .join('\n'),
    );

  it('maps PT headers, money, dates, and status', () => {
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: { suppliers: supplierCsv(), supplierBills: billCsv() },
      refs: emptyRefBundle(),
    });
    expect(plan.stats.suppliers.new).toBe(1);
    expect(plan.stats.supplierBills.new).toBe(1);
    const sup = plan.rows.find((r) => r.entity === 'suppliers')!;
    expect(sup.externalRef).toBe('dolibarr:supplier:sp1');
    expect(sup.payload?.active).toBe(1);
    expect(sup.payload?.tax_id_type).toBe('cnpj');
    const bill = plan.rows.find((r) => r.entity === 'supplierBills')!;
    expect(bill.payload?.amount_minor).toBe(123456);
    expect(bill.payload?.issued_on).toBe('2024-03-10');
    expect(bill.payload?.due_on).toBe('2024-04-10');
    expect(bill.payload?.status).toBe('open');
    expect(mapSupplierActive('inativo')).toEqual({ active: false });
    expect(mapSupplierBillStatus('pago', '0')).toEqual({ status: 'paid' });
    expect(mapSupplierBillStatus('cancelada', '0').error).toMatch(/cancelada/i);
  });

  it('classifies existing refs and duplicate keys', () => {
    const refs = emptyRefBundle();
    refs.inventorySupplier['dolibarr:supplier:sp1'] = 'uuid-s';
    refs.billingBill['dolibarr:supplier_bill:sb1'] = 'uuid-b';
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: {
        suppliers: supplierCsv('sp1;Duplicado;DUP;;;Ativo;'),
        supplierBills: billCsv(),
      },
      refs,
    });
    expect(plan.stats.suppliers.existing).toBe(1);
    expect(plan.stats.suppliers.errors).toBe(1);
    expect(plan.stats.supplierBills.existing).toBe(1);
  });

  it('rejects a supplier bill without due date and maps EN total header', () => {
    const noDue = buildPlan({
      preset: 'dolibarr',
      tables: { supplierBills: billCsv('sb3;FF-003;Fornecedor Alfa Ltda;NF-3;10/03/2024;;50,00;0;Não pago') },
      refs: emptyRefBundle(),
    });
    expect(noDue.rows.find((r) => r.externalRef.endsWith(':sb3'))!.messages.map((m) => m.text)).toContain('Vencimento obrigatório');
    const en = buildPlan({
      preset: 'dolibarr',
      tables: { supplierBills: parseCsv('Id;Company name;Due date;Total (inc. tax);Status\nx1;Fornecedor Alfa Ltda;2024-04-10;10.00;Unpaid') },
      refs: emptyRefBundle(),
    });
    expect(en.stats.supplierBills.new).toBe(1);
  });

  it('isolates bad rows in plan and runImport', async () => {
    const tables = {
      suppliers: supplierCsv('s9;;;;;;'),
      supplierBills: billCsv('sb2;FF-002;Fornecedor Alfa Ltda;NF-2;10/03/2024;10/04/2024;-10,00;0;Não pago'),
    };
    const plan = buildPlan({ preset: 'dolibarr', tables, refs: emptyRefBundle() });
    expect(plan.stats.suppliers.errors).toBe(1);
    expect(plan.rows.find((r) => r.entity === 'suppliers' && r.classification === 'error')!.messages[0].text).toBe('Nome obrigatório');
    expect(plan.stats.supplierBills.errors).toBe(1);
    expect(plan.stats.suppliers.new).toBe(1);
    const supplierRows: Record<string, unknown>[] = [];
    const billRows: Record<string, unknown>[] = [];
    const io: ImportIo = {
      action: vi.fn(async (id, args) => {
        const ref = String(args.external_ref ?? '');
        if (id === 'inventory.upsert_supplier_v1') {
          if (ref.endsWith(':sp-fail')) throw new Error('falha simulada');
          supplierRows.push({ external_ref: ref, id: `inv-${ref}` });
        }
        if (id === 'billing.upsert_bill_v1') {
          billRows.push({ external_ref: ref, id: `bill-${ref}` });
        }
        return { row_count: 1 };
      }),
      query: vi.fn(async () => ({ rows: [] })),
    };
    const planRun = buildPlan({
      preset: 'dolibarr',
      tables: {
        suppliers: parseCsv('Id;Nome\nsp-ok;Fornecedor Ok\nsp-fail;Fornecedor Falha\n'),
        supplierBills: billCsv(),
      },
      refs: emptyRefBundle(),
    });
    const res1 = await runImport(planRun, io, undefined, emptyRefBundle());
    expect(res1.failed).toBe(1);
    expect(res1.created).toBeGreaterThanOrEqual(2);
    const refs2 = refBundleFromRows([], [], supplierRows, billRows);
    const plan2 = buildPlan({
      preset: 'dolibarr',
      tables: {
        suppliers: parseCsv('Id;Nome\nsp-ok;Fornecedor Ok\n'),
        supplierBills: billCsv(),
      },
      refs: refs2,
    });
    const res2 = await runImport(plan2, io, undefined, refs2);
    expect(res2.created).toBe(0);
    expect(res2.updated).toBeGreaterThan(0);
  });
});

describe('stockBalances, quotes, orders', () => {
  const S = 'docimp';

  function baseRefs(): RefBundle {
    const refs = emptyRefBundle();
    refs.salesAccount['dolibarr:customer:101'] = 'acc-1';
    refs.salesAccount['dolibarr:customer:EA-docimp'] = 'acc-1';
    refs.salesAccount['dolibarr:customer:CLI-AUR'] = 'acc-1';
    refs.salesProduct['dolibarr:product:SKU-AUR-01'] = 'prod-1';
    refs.salesProduct['dolibarr:product:SKU-AUR-02'] = 'prod-2';
    return refs;
  }

  it('auto-maps PT Dolibarr headers for new entities', () => {
    const stock = parseCsv(loadFixture('pt-stock-balances.csv', S));
    const sm = buildColumnMap('dolibarr', 'stockBalances', stock.headers);
    expect(sm.sku).toBeTruthy();
    expect(sm.qty).toBeTruthy();

    const quotes = parseCsv(loadFixture('pt-quotes.csv', S));
    const qm = buildColumnMap('dolibarr', 'quotes', quotes.headers);
    expect(qm.code).toMatch(/proposta/i);
    expect(qm.customer_name).toBeTruthy();
    expect(qm.qty).toBeTruthy();

    const orders = parseCsv(loadFixture('pt-orders.csv', S));
    const om = buildColumnMap('dolibarr', 'orders', orders.headers);
    expect(om.code).toMatch(/pedido/i);
    expect(om.quote_ref).toBeTruthy();
  });

  it('validates stock qty and sku errors', () => {
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: { stockBalances: parseCsv('Ref.;SKU;Quantidade\n1;;0\n2;X;-1\n') },
      refs: emptyRefBundle(),
    });
    expect(plan.stats.stockBalances.errors).toBe(2);
    expect(parseImportQty('12,5').ok).toBe(true);
  });

  it('groups quote lines and flags header conflicts', () => {
    const good = parseCsv(loadFixture('pt-quotes.csv', S));
    const planOk = buildPlan({
      preset: 'dolibarr',
      tables: { quotes: good },
      refs: baseRefs(),
    });
    const q = planOk.rows.find((r) => r.entity === 'quotes');
    expect(q?.classification).toBe('new');
    expect((q?.payload?.lines as unknown[])?.length).toBe(2);

    const bad = parseCsv(
      'Ref. proposta;Company name;Status;Ref. produto;Quantidade\nP1;Comercial Aurora Ltda;0;SKU-A;1\nP1;Comercial Aurora Ltda;1;SKU-B;2\n',
    );
    const planBad = buildPlan({ preset: 'dolibarr', tables: { quotes: bad }, refs: baseRefs() });
    expect(planBad.rows[0].messages.some((m) => /dados diferentes/i.test(m.text))).toBe(true);
  });

  it('classifies existing stock and quotes from refs bundle', () => {
    const refs = baseRefs();
    refs.inventoryStockBalance['dolibarr:stock_balance:STK-X'] = 'sb-1';
    refs.salesQuote['dolibarr:quote:PROP-Y'] = 'q-1';
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: {
        stockBalances: parseCsv('Ref.;SKU;Quantidade\nSTK-X;SKU-AUR-01;1\n'),
        quotes: parseCsv(
          'Ref. proposta;Company name;Código de Cliente;Ref. produto;Quantidade\nPROP-Y;Comercial Aurora Ltda;CLI-AUR;SKU-AUR-01;1\n',
        ),
      },
      refs,
    });
    expect(plan.rows.find((r) => r.entity === 'stockBalances')?.classification).toBe('existing');
    expect(plan.rows.find((r) => r.entity === 'quotes')?.classification).toBe('existing');
  });

  it('maps quote and order statuses', () => {
    expect(mapQuoteStatus('0').status).toBe('draft');
    expect(mapQuoteStatus('validada').status).toBe('sent');
    expect(mapOrderStatus('-1').status).toBe('cancelled');
    expect(mapOrderStatus('entregue').status).toBe('delivered');
    expect(mapQuoteStatus('???').error).toBeTruthy();
  });

  it('runImport calls stock/quote/order actions and resolves quote on order', async () => {
    const actions: { id: string; args: Record<string, unknown> }[] = [];
    const io: ImportIo = {
      action: vi.fn(async (id, args) => {
        actions.push({ id, args: { ...args } });
        if (id === 'inventory.import_stock_balance_v1' && args.qty === '9') {
          throw Object.assign(new Error('saldo já importado com outra quantidade'), { code: 'IMPORT_FAILED' });
        }
        return { row_count: 1 };
      }),
      query: vi.fn(async () => ({ rows: [] })),
    };
    const refs = baseRefs();
    refs.inventoryStockBalance['dolibarr:stock_balance:STK-OLD'] = 'old';
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: {
        customers: parseCsv('Id;Nome;Código de Cliente\n101;Comercial Aurora Ltda;CLI-AUR\n'),
        products: parseCsv('Ref.;Label\nSKU-AUR-01;Painel\n'),
        stockBalances: parseCsv('Ref.;SKU;Quantidade\nSTK-NEW;SKU-AUR-01;5\nSTK-OLD;SKU-AUR-01;5\nSTK-BAD;SKU-AUR-01;9\n'),
        quotes: parseCsv('Ref. proposta;Company name;Ref. produto;Quantidade\nPROP-LINK;Comercial Aurora Ltda;SKU-AUR-01;2\n'),
        orders: parseCsv(
          'Ref. pedido;Company name;Ref. proposta;Ref. produto;Quantidade\nPED-LINK;Comercial Aurora Ltda;PROP-LINK;SKU-AUR-01;2\n',
        ),
      },
      refs,
    });
    const res = await runImport(plan, io, undefined, refs);
    expect(actions.some((a) => a.id === 'inventory.import_stock_balance_v1')).toBe(true);
    expect(actions.find((a) => a.id === 'sales.upsert_quote_v1')?.args.lines).toEqual([
      expect.objectContaining({ product_external_ref: 'dolibarr:product:SKU-AUR-01', qty: '2' }),
    ]);
    expect(actions.find((a) => a.id === 'sales.upsert_order_v1')?.args.quote_external_ref).toBe('dolibarr:quote:PROP-LINK');
    expect(res.skipped).toBeGreaterThanOrEqual(1);
    expect(res.errors.some((e) => e.entity === 'stockBalances' && /quantidade|saldo/i.test(e.text))).toBe(true);
    const stockIdx = actions.findIndex((a) => a.id === 'inventory.import_items_v1');
    const balIdx = actions.findIndex((a) => a.id === 'inventory.import_stock_balance_v1');
    expect(stockIdx).toBeGreaterThanOrEqual(0);
    expect(balIdx).toBeGreaterThan(stockIdx);
  });

  it('rejects order without quote ref when quote column set', () => {
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: {
        orders: parseCsv(
          'Ref. pedido;Company name;Ref. proposta;Ref. produto;Quantidade\nPED-1;Comercial Aurora Ltda;NOPE;SKU-AUR-01;1\n',
        ),
      },
      refs: baseRefs(),
    });
    expect(plan.rows[0].messages.some((m) => /Proposta de origem/.test(m.text))).toBe(true);
  });
});

describe('parseDate hardening', () => {
  it('rejects out-of-range times/offsets and accepts fractional seconds', () => {
    for (const bad of ['2024-03-15T25:00:00+00:00', '2024-03-15T10:00:00+24:00', '2024-03-15T10:00:00+03:60', '2024-03-15T10:60:00Z', '0050-01-01']) {
      expect(parseDate(bad).ok, bad).toBe(false);
    }
    expect(parseDate('2024-03-15T10:00:00.123Z')).toEqual({ ok: true, iso: '2024-03-15T10:00:00Z' });
  });
});

describe('template headers and review regressions', () => {
  it('maps SKU, number and unit price from the shipped templates', () => {
    const sm = buildColumnMap('dolibarr', 'stockBalances', parseCsv(templateCsv('stockBalances')).headers);
    expect(sm.sku).toBe('SKU');
    const qm = buildColumnMap('dolibarr', 'quotes', parseCsv(templateCsv('quotes')).headers);
    expect(qm.number).toBe('Ref. proposta');
    expect(qm.unit_price).toBe('Preço Unit. (liq.)');
    const om = buildColumnMap('dolibarr', 'orders', parseCsv(templateCsv('orders')).headers);
    expect(om.number).toBe('Ref. pedido');
    expect(om.unit_price).toBe('Preço Unit. (liq.)');
  });

  it('sends product ref as sku and keeps unit price and number', () => {
    const refs = emptyRefBundle();
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: {
        customers: parseCsv(templateCsv('customers')),
        quotes: parseCsv(templateCsv('quotes')),
      },
      refs,
    });
    const q = plan.rows.find((r) => r.entity === 'quotes');
    expect(q?.classification).toBe('new');
    expect(q?.payload?.number).toBe('PROP-2024-01');
    expect((q?.payload?.lines as Array<Record<string, string>>)[0]).toMatchObject({
      sku: 'SKU-AUR-01',
      unit_price_minor: '123456',
    });
  });

  it('maps Dolibarr numeric statuses', () => {
    expect(mapOrderStatus('3').status).toBe('delivered');
    expect(mapQuoteStatus('-1').status).toBe('declined');
  });

  it('reports incomplete lines and missing document keys', () => {
    const refs = emptyRefBundle();
    refs.salesAccount['dolibarr:customer:CLI-AUR'] = 'acc-1';
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: {
        quotes: parseCsv(
          'Ref. proposta;Código de Cliente;Ref. produto;Quantidade\nP1;CLI-AUR;SKU-A;1\nP1;CLI-AUR;SKU-B;\n;CLI-AUR;SKU-A;1\n',
        ),
      },
      refs,
    });
    const msgs = plan.rows.flatMap((r) => r.messages.map((m) => m.text));
    expect(msgs).toContain('Linha incompleta (SKU e quantidade)');
    expect(msgs).toContain('Chave estável ausente (id ou código)');
  });
});

describe('importLocationCode', () => {
  it('truncates to 24 characters before trimming edge hyphens', () => {
    const raw = `${'A'.repeat(23)}-${'B'.repeat(10)}`;
    expect(importLocationCode(raw)).toBe('A'.repeat(23));
    expect(importLocationCode('wh--main--warehouse--extra')).toBe('WH--MAIN--WAREHOUSE--EXT');
  });
});

describe('credit notes via import', () => {
  it('resolves source invoice by persisted Dolibarr id (ID fatura)', () => {
    const invId = '88001';
    const invRef = makeExternalRef('invoices', invId);
    const refs = emptyRefBundle();
    refs.billingInvoice[invRef] = 'flutics-inv-uuid';
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: {
        creditNotes: parseCsv(
          `Id;Ref.;ID fatura;Ref. fatura origem;Valor;Data;Motivo\n901;NC-X;${invId};WRONG-REF;120,00;20/04/2024;Devolução;`,
        ),
      },
      refs,
    });
    const row = plan.rows.find((r) => r.entity === 'creditNotes');
    expect(row?.classification).toBe('new');
    expect(row?.messages.some((m) => m.level === 'error')).toBe(false);
    expect(row?.payload?.invoice_external_ref).toBe(invRef);
  });

  it('re-import skips existing credit notes', async () => {
    const refs = emptyRefBundle();
    const cnRef = makeExternalRef('creditNotes', '501');
    const invRef = makeExternalRef('invoices', '401');
    refs.billingCreditNote[cnRef] = 'cn-1';
    refs.billingInvoice[invRef] = 'inv-1';
    const plan = buildPlan({
      preset: 'dolibarr',
      tables: {
        creditNotes: parseCsv(
          'Id;Ref.;ID fatura;Ref. fatura origem;Valor;Data;Motivo\n501;NC-1;401;FAT-1;50,00;01/01/2024;Teste;',
        ),
      },
      refs,
    });
    expect(plan.stats.creditNotes.existing).toBe(1);
    const io: ImportIo = {
      action: vi.fn(async () => ({ row_count: 0 })),
      query: vi.fn(async () => ({ rows: [] })),
    };
    const res = await runImport(plan, io, undefined, refs);
    expect(res).toMatchObject({ created: 0, updated: 0, skipped: 1, failed: 0 });
  });
});

describe('partial payments via import', () => {
  it('runImport records two payments below invoice total', async () => {
    const invKey = '9001';
    const invRef = makeExternalRef('invoices', invKey);
    const refs = emptyRefBundle();
    refs.billingClient['dolibarr:customer:101'] = 'c1';
    refs.billingInvoice[invRef] = invRef;
    refs.salesAccount['dolibarr:customer:101'] = 'a1';
    const tables = {
      customers: parseCsv('ID da empresa;Company name;Código de Cliente\n101;Acme;CLI-9001;'),
      invoices: parseCsv(
        `ID da empresa;Company name;ID fatura;Ref. fatura;Invoice date;Data Vencimento;Total;Pago completamente;Status da fatura\n101;Acme;${invKey};INV-9001;01/03/2024;01/04/2024;1.000,00;0;1;`,
      ),
      payments: parseCsv(
        `ID pagamento;Ref. do pagamento;ID fatura;Ref. fatura;Valor do pagamento distribuído na fatura;Date of payment\n501;P1;${invKey};INV-9001;250,00;10/03/2024\n502;P2;${invKey};INV-9001;250,00;15/03/2024;`,
      ),
    };
    const plan = buildPlan({ preset: 'dolibarr', tables, refs });
    const paid = new Map<string, number>();
    const io: ImportIo = {
      action: async (id, args) => {
        if (id === 'billing.upsert_payment_v1') {
          const inv = String(args.invoice_external_ref);
          paid.set(inv, (paid.get(inv) ?? 0) + Number(args.amount_minor));
        }
        return { row_count: 1 };
      },
      query: async () => ({ rows: [] }),
    };
    await runImport(plan, io, undefined, refs);
    expect(paid.get(invRef)).toBe(50000);
    expect(paid.get(invRef)).toBeLessThan(100000);
  });
});
