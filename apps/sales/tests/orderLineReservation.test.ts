import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const sales = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');

describe('confirmed order line qty and reservation', () => {
  const materialTrigger =
    sales.match(
      /create or replace function \{schema\}\.trg_order_line_material\(\)[\s\S]*?end; \$\$;/,
    )?.[0] ?? '';

  it('recomputes material need when qty changes in either direction and marks the order pending', () => {
    expect(materialTrigger).toMatch(
      /new\.qty is distinct from old\.qty and not coalesce\(new\.cancelled, false\)/,
    );
    expect(materialTrigger).not.toMatch(/new\.qty < old\.qty/);
    expect(materialTrigger).toMatch(/set reservation_state = 'pending'/);
  });

  it('save_order_line asks Inventory to replace reservations after a line change on an open order', () => {
    expect(sales).toMatch(
      /id: save_order_line[\s\S]*type: sales\.reservation_requested\.v1[\s\S]*o\.reservation_state = 'pending'/,
    );
    expect(sales).toMatch(
      /id: save_order_line[\s\S]*sales_reservation_event\(o\.id\)/,
    );
  });

  it('sales_order_lines.qty has a positive minimum so material rescale never divides by zero', () => {
    expect(sales).toMatch(
      /sales_order_lines:[\s\S]*?qty: \{ type: "numeric\(18,4\)", required: true, min: 0\.0001 \}/,
    );
  });
});
