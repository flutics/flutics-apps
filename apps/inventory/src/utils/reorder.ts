export function suggestReorderQty(row: {
  available: unknown;
  incoming_qty: unknown;
  min_qty: unknown;
  reorder_qty: unknown;
}): number {
  const available = Number(row.available);
  const incoming = Number(row.incoming_qty);
  const minQty = Number(row.min_qty);
  const reorderQty = Number(row.reorder_qty);
  return Math.max(reorderQty, minQty - (available + incoming), 0);
}

export function defaultSupplierId(rows: { supplier_id?: string | null }[]): string | undefined {
  const counts = new Map<string, number>();
  for (const r of rows) {
    const id = r.supplier_id;
    if (id == null || id === '') continue;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  let best: string | undefined;
  let bestN = 0;
  for (const [id, n] of counts) {
    if (n > bestN) {
      bestN = n;
      best = id;
    }
  }
  return best;
}