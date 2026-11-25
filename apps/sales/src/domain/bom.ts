/** qty_required for one order line (matches confirm_order explosion). */
export function bomQtyRequired(lineQty: number, qtyPer: number, scrapPct: number): number {
  return lineQty * qtyPer * (1 + scrapPct / 100);
}

export function lineTotalMinor(
  qty: number,
  unitPriceMinor: bigint | number,
  discountBp: number,
  places = 2,
): bigint {
  const raw = qty * Number(unitPriceMinor) * (1 - discountBp / 10000);
  return BigInt(roundHalfEven(raw, places));
}

/** Banker's rounding to `places` decimal digits (matches SQL round_half_even). */
export function roundHalfEven(val: number, places: number): number {
  if (!Number.isFinite(val)) return val;
  const p = Math.max(0, places);
  const factor = 10 ** p;
  const scaled = val * factor;
  const whole = Math.trunc(scaled);
  const rem = scaled - whole;
  if (Math.abs(rem) > 0.5) return (Math.sign(val) * (Math.abs(whole) + 1)) / factor;
  if (Math.abs(rem) < 0.5) return whole / factor;
  return (Math.abs(whole) % 2 === 0 ? whole : Math.sign(val) * (Math.abs(whole) + 1)) / factor;
}