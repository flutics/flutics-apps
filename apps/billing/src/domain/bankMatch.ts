function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '');
}

function tokens(s: string): string[] {
  return stripAccents(s.toLowerCase())
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
}

export type MatchTarget = {
  kind: 'invoice' | 'supplier_bill';
  id: string;
  label: string;
  counterparty: string;
  due_date: string;
  open_minor: number;
  currency: string;
};

export type ScoredTarget = MatchTarget & { score: number };

export type BankLine = {
  amount_minor: number;
  currency: string;
  transaction_date: string;
  description: string;
};

export function suggestMatches(line: BankLine, targets: MatchTarget[]): ScoredTarget[] {
  if (line.amount_minor === 0) return [];
  const absAmt = Math.abs(line.amount_minor);
  const dir = line.amount_minor > 0 ? 'invoice' : 'supplier_bill';
  const txDate = String(line.transaction_date).slice(0, 10);
  const descTok = new Set(tokens(line.description));

  const scored: ScoredTarget[] = [];
  for (const t of targets) {
    if (t.kind !== dir) continue;
    const cur = t.currency || 'BRL';
    if (cur !== (line.currency || 'BRL')) continue;
    const open = Number(t.open_minor);
    if (dir === 'invoice') {
      if (open < absAmt) continue;
    } else if (open !== absAmt) continue;

    let score = 0;
    if (open === absAmt) score += 1000;
    else score += 500;

    const due = String(t.due_date).slice(0, 10);
    const dayDiff = Math.abs((Date.parse(`${txDate}T12:00:00Z`) - Date.parse(`${due}T12:00:00Z`)) / 86400000);
    if (Number.isFinite(dayDiff)) score += Math.max(0, 120 - Math.min(120, Math.round(dayDiff)));

    for (const tok of tokens(t.counterparty)) {
      if (descTok.has(tok)) score += 15;
    }

    scored.push({ ...t, open_minor: open, score });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const dd = String(a.due_date).slice(0, 10).localeCompare(String(b.due_date).slice(0, 10));
    if (dd !== 0) return dd;
    return a.label.localeCompare(b.label);
  });
  return scored;
}

export function eligibleTargets(line: BankLine, targets: MatchTarget[]): MatchTarget[] {
  if (line.amount_minor === 0) return [];
  const absAmt = Math.abs(line.amount_minor);
  const dir = line.amount_minor > 0 ? 'invoice' : 'supplier_bill';
  return targets.filter((t) => {
    if (t.kind !== dir) return false;
    if ((t.currency || 'BRL') !== (line.currency || 'BRL')) return false;
    const open = Number(t.open_minor);
    if (dir === 'supplier_bill') return open === absAmt;
    return open >= absAmt;
  });
}