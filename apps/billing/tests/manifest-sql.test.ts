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

describe('recurring bill templates manifest', () => {
  it('declares bill_templates, schedule, idempotency and paused/end_date guards', () => {
    expect(yaml).toMatch(/^\s+bill_templates:/m);
    expect(yaml).toContain('id: generate_due_bill_templates');
    expect(yaml).toContain('billing_generate_due_bill_templates()');
    expect(yaml).toMatch(/name: billing_recurring_bills[\s\S]*cron: "10 6 \* \* \*"[\s\S]*action: generate_due_bill_templates/);
    expect(yaml).toMatch(/v_sk := 'tpl:'[\s\S]*on conflict \(source_key\) where source_key is not null and deleted_at is null do nothing/);
    expect(yaml).toMatch(/billing_generate_due_bill_templates[\s\S]*status = 'active'/);
    expect(yaml).toMatch(/billing_generate_due_templates[\s\S]*status = 'active'/);
    expect(yaml).toMatch(/invoice_templates:[\s\S]*status: \{ type: enum, values: \[active, paused\]/);
    expect(yaml).toMatch(/billing_template_period_client_ref/);
  });

  it('keeps status on edit: save actions default status to empty and SQL coalesces it', () => {
    expect(yaml).toContain("nullif(:status,''), nullif(:end_date,'')::date)");
    expect(yaml).toContain('status = coalesce(p_status, status)');
    expect(yaml).not.toMatch(/(p_lines|p_notes\), ''\)), status = p_status,/);
  });
});

describe('import credit note contract', () => {
  it('declares billing_upsert_credit_note and upsert_credit_note_v1', () => {
    expect(yaml).toMatch(/billing_upsert_credit_note\(/);
    expect(yaml).toMatch(/id: upsert_credit_note_v1[\s\S]*billing_upsert_credit_note\(:external_ref/);
    const cnAction = yaml.match(/- id: upsert_credit_note_v1[\s\S]*?(?=\n  - id: )/)?.[0] ?? '';
    expect(cnAction).not.toMatch(/mutations:/);
    expect(yaml).toMatch(/credit_notes:[\s\S]*external_ref: \{ type: text, max_length: 200 \}/);
    expect(yaml).toMatch(/billing_external_refs_v1[\s\S]*select 'credit_note', external_ref/);
  });
});

describe('credit notes manifest', () => {
  it('drops the 4-arg issuer, accepts optional issued_on and rejects bad amounts and future dates', () => {
    expect(yaml).toMatch(/drop function if exists \{schema\}\.billing_issue_credit_note\(uuid,bigint,text,uuid\)/);
    expect(yaml).toMatch(
      /billing_issue_credit_note\(p_invoice_id uuid, p_amount bigint, p_reason text, p_client_ref uuid, p_issued_on date default null\)/,
    );
    expect(yaml).toMatch(/p_issued_on is not null and p_issued_on > v_today[\s\S]*A data da nota de crédito não pode ser no futuro/);
    expect(yaml).toMatch(/v_inv\.status is null or v_inv\.status not in \('issued', 'partial', 'paid'\)[\s\S]*Esta fatura não aceita notas de crédito/);
    expect(yaml).toMatch(/p_amount <= 0 or p_amount > v_inv\.total_minor - v_credited[\s\S]*O crédito precisa ser maior que zero/);
    expect(yaml).toMatch(/coalesce\(p_issued_on, v_today\)/);
    expect(yaml).toMatch(
      /issue_credit_note[\s\S]*issued_on: \{ type: text, optional: true, default: "" \}[\s\S]*billing_issue_credit_note\(:invoice_id, :amount_minor, :reason, nullif\(:client_ref, ''\)::uuid, nullif\(:issued_on, ''\)::date\)/,
    );
  });

  it('declares invoice_credits_list and credits on invoices_list', () => {
    expect(yaml).toContain('id: invoice_credits_list');
    expect(yaml).toMatch(/invoice_credits_list[\s\S]*invoice_id: \{ type: uuid, required: true \}/);
    expect(yaml).toMatch(/invoice_credits_list[\s\S]*n\.deleted_at is null and n\.invoice_id = :invoice_id/);
    expect(yaml).toMatch(/invoices_list[\s\S]*credited_minor/);
  });

  it('nets issued credit notes in billing_net_paid and aging or cashflow queries', () => {
    expect(yaml).toMatch(/billing_net_paid[\s\S]*credit_notes[\s\S]*status = 'issued'/);
    expect(yaml).toMatch(/cash_aging_items[\s\S]*billing_net_paid/);
    expect(yaml).toMatch(/credits_accrual[\s\S]*credit_notes/);
  });
});

describe('send_overdue_reminder manifest', () => {
  it('declares cooldown, balance checks, stamp and e-mail body fields', () => {
    expect(yaml).toContain('id: send_overdue_reminder');
    expect(yaml).toMatch(/send_overdue_reminder[\s\S]*id: recipient[\s\S]*id: overdue_balance[\s\S]*id: cooldown/);
    expect(yaml).toMatch(/send_overdue_reminder[\s\S]*id: cooldown[\s\S]*interval '24 hours'[\s\S]*ALREADY_REMINDED/);
    expect(yaml).toMatch(/send_overdue_reminder[\s\S]*billing_stamp_invoice_reminder\(:invoice_id\)/);
    expect(yaml).toMatch(/last_reminded_at: \{ type: timestamp \}/);
    expect(yaml).toMatch(/reminder_count: \{ type: int, default: 0, min: 0 \}/);
    expect(yaml).toMatch(/billing_stamp_invoice_reminder[\s\S]*reminder_count = coalesce\(reminder_count, 0\) \+ 1/);
    expect(yaml).toMatch(/send_overdue_reminder[\s\S]*Lembrete de pagamento[\s\S]*\{\{args\.due_date\}\}[\s\S]*\{\{args\.days_overdue\}\}[\s\S]*\{\{args\.balance\}\}/);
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