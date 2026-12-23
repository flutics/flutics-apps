export type StocktakeLine = { expected: number; counted: number | null };

export function stocktakeDiff(line: StocktakeLine): number | null {
  if (line.counted == null) return null;
  return line.counted - line.expected;
}

export function summarize(lines: StocktakeLine[]) {
  let counted = 0;
  let divergences = 0;
  let overages = 0;
  let shortages = 0;
  for (const line of lines) {
    if (line.counted == null) continue;
    counted += 1;
    const d = line.counted - line.expected;
    if (d === 0) continue;
    divergences += 1;
    if (d > 0) overages += 1;
    else shortages += 1;
  }
  return { counted, divergences, overages, shortages };
}