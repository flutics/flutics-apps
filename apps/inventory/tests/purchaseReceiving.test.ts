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
});