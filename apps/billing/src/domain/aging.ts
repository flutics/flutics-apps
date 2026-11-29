/** Aging bucket sort order for receivables UI. */
export const AGING_BUCKET_ORDER = ['a_vencer', '1_30', '31_60', '61_90', '90_plus'] as const;

export type AgingBucket = (typeof AGING_BUCKET_ORDER)[number];

export function sortAgingBuckets<T extends { bucket: string }>(rows: T[]): T[] {
  const rank = new Map(AGING_BUCKET_ORDER.map((b, i) => [b, i]));
  return [...rows].sort((a, b) => (rank.get(a.bucket as AgingBucket) ?? 99) - (rank.get(b.bucket as AgingBucket) ?? 99));
}

export function sumAgingMinor(rows: { total_minor?: number | bigint }[]): bigint {
  return rows.reduce((s, r) => s + BigInt(r.total_minor ?? 0), 0n);
}

export function splitInstallments(totalMinor: bigint, count: number): bigint[] {
  if (count < 1) return [totalMinor];
  const base = totalMinor / BigInt(count);
  const rem = totalMinor % BigInt(count);
  return Array.from({ length: count }, (_, i) => base + (i < Number(rem) ? 1n : 0n));
}
/** Monthly schedule from the first due date (YYYY-MM-DD); short months clamp to their last day. */
export function schedule(totalMinor: number, count: number, firstDue: string): { seq: number; due_date: string; amount_minor: number }[] {
  const [y, m, d] = firstDue.split('-').map(Number);
  return splitInstallments(BigInt(totalMinor), count).map((amount, i) => {
    const lastDay = new Date(Date.UTC(y, m + i, 0)).getUTCDate();
    const due = new Date(Date.UTC(y, m - 1 + i, Math.min(d, lastDay)));
    return { seq: i + 1, due_date: due.toISOString().slice(0, 10), amount_minor: Number(amount) };
  });
}

/** Server rounds each line the same way (quantity × unit price, to the minor unit). */
export const lineTotalMinor = (qty: number, unitMinor: number) => Math.round(Number((qty * unitMinor).toFixed(4)));

/** Unit price after the Sales line discount, which only the line total carries. */
export function netUnitMinor(line: { order_qty: number; unit_price_minor: number; line_total_minor: number }): number {
  const qty = Number(line.order_qty);
  return qty > 0 ? Math.round(Number(line.line_total_minor) / qty) : Number(line.unit_price_minor);
}
