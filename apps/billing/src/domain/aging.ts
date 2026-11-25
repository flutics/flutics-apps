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