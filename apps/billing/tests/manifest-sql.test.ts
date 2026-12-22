import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const yaml = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');

/** Param name (without p_ prefix) -> Postgres type from DDL `billing_*` functions. */
function billingFunctionParamTypes(): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const re = /create or replace function \{schema\}\.(billing_\w+)\(([\s\S]*?)\)\s*returns/g;
  for (const m of yaml.matchAll(re)) {
    const name = m[1];
    const raw = m[2].replace(/\n\s*/g, ' ').trim();
    if (!raw) {
      out.set(name, []);
      continue;
    }
    const types = raw.split(',').map((chunk) => {
      // `p_name type [default ...]`: the type is the second token.
      const type = chunk.trim().split(/\s+/)[1];
      return /^(int|integer|int4)$/.test(type) ? 'int' : type;
    });
    out.set(name, types);
  }
  return out;
}

function splitTopLevelArgs(inner: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === ',' && depth === 0) {
      args.push(inner.slice(start, i).trim());
      start = i + 1;
    }
  }
  args.push(inner.slice(start).trim());
  return args.filter(Boolean);
}

/** `:name` binders in a billing_*(...) call inside action assertion SQL. */
function billingCalls(): { fn: string; args: string[] }[] {
  const actionsIdx = yaml.indexOf('\nactions:');
  const section = actionsIdx >= 0 ? yaml.slice(actionsIdx) : yaml;
  const calls: { fn: string; args: string[] }[] = [];
  const re = /billing_(\w+)\(/g;
  for (const m of section.matchAll(re)) {
    const fn = `billing_${m[1]}`;
    let i = m.index! + m[0].length;
    let depth = 1;
    const start = i;
    while (i < section.length && depth > 0) {
      const c = section[i];
      if (c === '(') depth++;
      else if (c === ')') depth--;
      i++;
    }
    calls.push({ fn, args: splitTopLevelArgs(section.slice(start, i - 1)) });
  }
  return calls;
}

function bareBind(expr: string): string | null {
  const m = expr.trim().match(/^:(\w+)$/);
  return m ? m[1] : null;
}

describe('billing action SQL vs billing_* function signatures', () => {
  it('casts int function params when the binder would otherwise be bigint', () => {
    const sigs = billingFunctionParamTypes();
    const mismatches: string[] = [];

    for (const { fn, args } of billingCalls()) {
      const types = sigs.get(fn);
      if (!types) continue;
      args.forEach((expr, i) => {
        const want = types[i];
        if (want !== 'int') return;
        const bind = bareBind(expr);
        if (bind) mismatches.push(`${fn} arg ${i + 1} (:${bind}) needs ::int (function expects int)`);
      });
    }

    expect(mismatches).toEqual([]);
  });
});

describe('recurring invoice schedule manifest', () => {
  it('declares generate_due_invoice_templates and billing_recurring_invoices', () => {
    expect(yaml).toContain('id: generate_due_invoice_templates');
    expect(yaml).toContain('billing_generate_due_templates()');
    expect(yaml).toMatch(/name: billing_recurring_invoices[\s\S]*action: generate_due_invoice_templates/);
  });
});

describe('purchase receipt payables', () => {
  it('stores po reference on bills and backfills from receipts', () => {
    expect(yaml).toMatch(/po_id: \{ type: uuid \}/);
    expect(yaml).toMatch(/po_number: \{ type: text, max_length: 32 \}/);
    expect(yaml).toMatch(/insert into \{schema\}\.bills \([^)]*po_id, po_number\)/);
    expect(yaml).toMatch(
      /jsonb_to_recordset\(p_receipts\) as r\([^)]*po_id uuid, po_number text\)/,
    );
    expect(yaml).toMatch(/update \{schema\}\.bills b set po_id = r\.po_id, po_number = nullif\(r\.po_number, ''\)/);
    expect(yaml).toMatch(/bills_list[\s\S]*po_id, po_number/);
  });
});