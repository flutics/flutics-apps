import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const yaml = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');

describe('flutics_rt SQL wrappers', () => {
  it('use dollar-quoted bodies (valid on publish migrate)', () => {
    expect(yaml).toMatch(/flutics_rt\.post_work_order_stock[\s\S]*as \$pws\$ select/);
    expect(yaml).toMatch(/flutics_rt\.release_line_reservations[\s\S]*as \$rlr\$ select/);
  });
});