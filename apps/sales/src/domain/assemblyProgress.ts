export type LineAvailabilityRow = {
  item_id: string;
  qty_required: number;
  consumed_movement?: number;
};

/** Estimates finished-good units currently in assembly from per-component consumption. */
export function assemblyUnitsInProgress(
  lineQty: number,
  finishedQty: number,
  rows: LineAvailabilityRow[],
): number {
  if (lineQty <= 0 || rows.length === 0) return 0;
  let minSets = lineQty;
  for (const r of rows) {
    const required = Number(r.qty_required);
    const consumed = Number(r.consumed_movement ?? 0);
    if (required <= 0) continue;
    const perUnit = required / lineQty;
    if (perUnit <= 0) continue;
    minSets = Math.min(minSets, Math.floor(consumed / perUnit));
  }
  return Math.max(0, minSets - Number(finishedQty));
}