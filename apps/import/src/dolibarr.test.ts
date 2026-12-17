import { describe, expect, it, vi } from 'vitest';
import {
  buildPlan,
  detectDelimiterFromHeader,
  emptyRefBundle,
  errorsToCsv,
  mapInvoiceStatus,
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
  });
});

describe('errorsToCsv', () => {
  it('neutralizes formula injection', () => {
    const csv = errorsToCsv([{ entity: 'customers', line: 2, externalRef: 'x', text: '=1+1' }]);
    expect(csv).toContain("'=1+1");
  });
});