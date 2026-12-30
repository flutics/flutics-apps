import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const yaml = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');

describe('purchase draft mark ordered', () => {
  it('allows approved -> sent without email', () => {
    expect(yaml).toMatch(/approved: \{ send: sent, mark_ordered: sent/);
    expect(yaml).toContain('- id: mark_purchase_draft_ordered');
    const block = yaml.slice(yaml.indexOf('- id: mark_purchase_draft_ordered'), yaml.indexOf('- id: send_purchase_draft'));
    expect(block).toContain('event: mark_ordered');
    expect(block).not.toContain('after_commit');
  });
});