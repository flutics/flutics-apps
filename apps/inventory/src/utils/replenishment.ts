export function roundUpToMultiple(qty: number, step: number): number {
  if (step <= 0) return qty;
  return Math.ceil(qty / step) * step;
}

export type ReplenishInput = {
  available: number;
  minQty: number;
  reorderQty: number;
  shortageQty: number;
  incomingQty: number;
  moq: number;
  packQty: number;
};

/** Suggested purchase qty with MOQ/pack rounding (client preview of server logic). */
export function suggestReplenishmentQty(input: ReplenishInput): number {
  const gap = Math.max(0, input.minQty - input.available - input.incomingQty);
  let qty = input.shortageQty + gap;
  if (input.minQty > 0 && input.available < input.minQty) {
    qty = Math.max(qty, input.reorderQty);
  }
  if (qty <= 0 && input.minQty > 0 && input.available < input.minQty) {
    qty = Math.max(input.reorderQty, input.moq, 1);
  }
  qty = roundUpToMultiple(qty, input.moq > 0 ? input.moq : 1);
  qty = roundUpToMultiple(qty, input.packQty > 0 ? input.packQty : 1);
  if (qty <= 0) qty = input.moq > 0 ? input.moq : 1;
  return qty;
}