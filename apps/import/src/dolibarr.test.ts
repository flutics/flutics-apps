import { describe, expect, it, vi } from 'vitest';
import {
  buildPlan,
  detectDelimiterFromHeader,
  emptyRefBundle,
  errorsToCsv,
  mapInvoiceStatus,
  mapPayMethod,
  mapRole,
  parseCountry,
  parseCsv,
  parseDate,
  parseMoneyToMinor,
  runImport,
  type ImportIo,
} from './dolibarr';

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
    expect(parseDate('2024-03-15').ok).toBe(true);
    expect(parseDate('15/03/2024').ok).toBe(true);
    expect(parseDate('32/01/2024').ok).toBe(false);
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
});

describe('mapRole and mapPayMethod', () => {
  it('returns empty string when input is empty or unmapped', () => {
    expect(mapRole('')).toBe('');
    expect(mapRole('desconhecido')).toBe('');
    expect(mapRole('comprador')).toBe('buyer');
    expect(mapPayMethod('')).toBe('');
    expect(mapPayMethod('cheque')).toBe('');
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

  it('sends empty role and payment method in payload when unmapped', () => {
    const customers = parseCsv('id;nome\n1;Cliente');
    const contacts = parseCsv('id;nome;email;socid\n1;C;c@t;1');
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
});

describe('errorsToCsv', () => {
  it('neutralizes formula injection', () => {
    const csv = errorsToCsv([{ entity: 'customers', line: 2, externalRef: 'x', text: '=1+1' }]);
    expect(csv).toContain("'=1+1");
  });
});