import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const yaml = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'flutics.yaml'), 'utf8');

describe('inventory purchase receiving manifest', () => {
  it('guards receive_draft_line status and qty', () => {
    expect(yaml).toContain('- id: receive_draft_line');
    expect(yaml).toContain("code: PO_NOT_RECEIVABLE");
    expect(yaml).toContain("d.status in ('sent', 'partially_received')");
    expect(yaml).toContain('- id: qty_positive');
    expect(yaml).toContain('reason: ":reason"');
    expect(yaml).toContain('default: "Recebimento de minuta"');
  });

  it('blocks cancel when lines have receipts', () => {
    expect(yaml).toContain('- id: cancel_purchase_draft');
    expect(yaml).toContain('code: PO_HAS_RECEIPTS');
    expect(yaml).toContain('l.received_qty > 0');
  });

  it('exposes draft_receipts query', () => {
    expect(yaml).toContain('- id: draft_receipts');
    expect(yaml).toContain('m.reverses_id is null');
    expect(yaml).toContain('as reversed');
  });

  it('adds purchase_order_receiving_v1 without touching legacy receipt exports', () => {
    expect(yaml).toContain('- name: purchase_order_receiving_v1');
    expect(yaml).toContain('share_with: [app:billing]');
    expect(yaml).toContain('- name: receipts_v1');
    expect(yaml).toContain('- name: receipts_v2');
    expect(yaml).toContain('- name: receipt_reversals_v1');
  });

  it('aggregates partial receipts across multiple movements per PO', () => {
    const view = yaml.match(/- name: purchase_order_receiving_v1[\s\S]*?\n  - name:/)?.[0] ?? '';
    expect(view).toContain('coalesce(sum(l.qty), 0) as ordered_qty');
    expect(view).toContain('coalesce(sum(l.received_qty), 0) as received_qty');
    expect(view).toContain('coalesce(sum(l.line_total_minor), 0)::bigint as ordered_minor');
    expect(view).toContain('coalesce(sum(round(l.received_qty * l.unit_price_minor))::bigint, 0) as received_minor');
    expect(view).toMatch(/where d\.deleted_at is null and d\.status not in \('draft', 'cancelled'\)/);
    expect(view).toContain('group by d.id, d.number, s.name, d.status, d.currency');
    const receipts = yaml.match(/- name: receipts_v2[\s\S]*?\n  - name:/)?.[0] ?? '';
    expect(receipts).toContain('round(m.qty * l.unit_price_minor)::bigint as amount_minor');
    expect(receipts).toContain('d.id as po_id, d.number as po_number');
    expect(receipts).toContain("where m.kind = 'receipt' and m.deleted_at is null");
  });

  it('guards receipt line ownership, PO status and over-receipt tolerance in the trigger', () => {
    const fn = yaml.match(/create or replace function \{schema\}\.trg_receipt_tolerance[\s\S]*?\$rt\$;/)?.[0] ?? '';
    expect(fn).toMatch(/if new\.kind <> 'receipt' or new\.purchase_draft_line_id is null or new\.reverses_id is not null then return new; end if;/);
    expect(fn).toMatch(/select d\.status, l\.item_id into v_status, v_item/);
    expect(fn).toMatch(/if v_status is null or v_status not in \('sent', 'partially_received'\)/);
    expect(fn).toMatch(/if v_item is distinct from new\.item_id then\s+raise exception 'Linha da minuta não corresponde ao item\.'/);
    expect(fn).toMatch(/for update of d/);
    expect(fn).toMatch(/v_recv \+ new\.qty > v_qty \* \(1 \+ coalesce\(v_tol, 0\) \/ 100\)/);
  });

  it('moves the PO status to partially_received/received and back on reversal', () => {
    const fn = yaml.match(/create or replace function \{schema\}\.trg_stock_movement[\s\S]*?\$\$;/)?.[0] ?? '';
    expect(fn).toContain('update {schema}.purchase_draft_lines set received_qty = received_qty + new.qty');
    expect(fn).toMatch(/select bool_and\(received_qty >= qty\) into v_auto from \{schema\}\.purchase_draft_lines where draft_id = v_draft_id and deleted_at is null/);
    expect(fn).toMatch(/set status = case when v_auto then 'received' else 'partially_received' end/);
    const reverse = yaml.match(/create or replace function \{schema\}\.inventory_reverse_movement[\s\S]*?\$rv\$;/)?.[0] ?? '';
    expect(reverse).toMatch(/update \{schema\}\.purchase_draft_lines set received_qty = greatest\(0, received_qty - m\.qty\)/);
    expect(reverse).toMatch(/set status = case when v_left then 'partially_received' else 'sent' end/);
    expect(yaml).toMatch(/purchase_draft:[\s\S]*sent: \{ receive_partial: partially_received, receive_full: received, cancel: cancelled \}[\s\S]*partially_received: \{ receive_full: received, cancel: cancelled \}/);
  });
});